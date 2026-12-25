import { GoogleGenAI } from '@google/genai';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../../config/env.js';
import { repositories } from '../../repositories/index.js';
import {
  Citation,
  DifficultyLevel,
  QuestionType,
  SummaryDetailLevel,
  SummaryEnhancementMode,
  SummaryFormat,
  SummaryMode,
} from '../../types/models.js';
import { AppError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { isDuplicateText } from '../../utils/similarity.js';

const AI_TIMEOUT_MS = 45_000;
const MAX_RETRIES = 2;
const DIRECT_SUMMARY_CHAR_LIMIT = 14_000;
const SUMMARY_CHUNK_CHAR_SIZE = 12_000;

export interface GeminiGenerationResult {
  text: string;
  model: string;
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
}

export interface GeneratedQuizQuestion {
  type: QuestionType;
  topic: string;
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

export interface GeneratedFlashcardItem {
  front: string;
  back: string;
  topic: string;
}

export interface ExtractedConceptResult {
  concepts: Array<{
    label: string;
    description: string;
    category: string;
    importance: number;
  }>;
  relationships: Array<{
    source: string;
    target: string;
    relation: string;
  }>;
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getClient(): GoogleGenAI {
  if (!env.isGeminiConfigured) {
    throw new AppError(
      'Gemini API is not configured. Please set a valid GEMINI_API_KEY in backend/.env.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }
  if (!cachedClient || cachedApiKey !== env.GEMINI_API_KEY) {
    cachedClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    cachedApiKey = env.GEMINI_API_KEY;
  }
  return cachedClient;
}

function getHttpStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null) {
    const candidate = (err as { status?: unknown; statusCode?: unknown }).status ??
      (err as { statusCode?: unknown }).statusCode;
    if (typeof candidate === 'number') return candidate;
  }
  return undefined;
}

function sanitizeErrorMessage(msg: string): string {
  // Ensure no accidental API key leakage in user-facing or logged error strings
  if (env.GEMINI_API_KEY && msg.includes(env.GEMINI_API_KEY)) {
    return msg.replaceAll(env.GEMINI_API_KEY, '[REDACTED]');
  }
  return msg;
}

function mapGeminiError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  const status = getHttpStatus(err);
  const rawMsg = err instanceof Error ? err.message : String(err);
  const msg = sanitizeErrorMessage(rawMsg);
  const lower = msg.toLowerCase();

  // Permanent: 404 model not found
  if (
    status === 404 ||
    lower.includes('not_found') ||
    lower.includes('no longer available') ||
    (lower.includes('model') && lower.includes('not found'))
  ) {
    return new AppError(
      `Configured Gemini model "${env.GEMINI_MODEL}" was not found or is no longer available. Please update GEMINI_MODEL in backend/.env and restart the backend.`,
      404,
      'AI_MODEL_NOT_FOUND'
    );
  }

  // Permanent: 401 invalid API key
  if (
    status === 401 ||
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid') ||
    lower.includes('unauthenticated') ||
    lower.includes('unauthorized')
  ) {
    return new AppError(
      'Invalid or unauthorized Gemini API key. Please check GEMINI_API_KEY in backend/.env.',
      401,
      'AI_INVALID_KEY'
    );
  }

  // Permanent: 403 permission error
  if (status === 403 || lower.includes('permission denied') || lower.includes('forbidden')) {
    return new AppError(
      'Access denied by Gemini API. Verify that your API key has permission to use the configured model.',
      403,
      'AI_FORBIDDEN'
    );
  }

  // Permanent: 400 invalid request
  if (status === 400 || lower.includes('invalid_request') || lower.includes('invalid_argument')) {
    return new AppError(
      `Invalid Gemini API request: ${msg}`,
      400,
      'AI_INVALID_REQUEST'
    );
  }

  // Rate limit / quota
  if (
    status === 429 ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted')
  ) {
    return new AppError(
      'Gemini API quota or rate limit exceeded. Please wait and try again later.',
      429,
      'AI_QUOTA_EXCEEDED'
    );
  }

  // Transient: timeout
  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('abort')) {
    return new AppError(
      'Gemini API request timed out. Please try again.',
      504,
      'AI_TIMEOUT'
    );
  }

  // Transient: network / connectivity
  if (
    lower.includes('connection error') ||
    lower.includes('fetch failed') ||
    lower.includes('econnreset') ||
    lower.includes('enotfound') ||
    lower.includes('network')
  ) {
    return new AppError(
      'Unable to reach the Gemini API due to a network error. Please check your connection and try again.',
      503,
      'AI_NETWORK_ERROR'
    );
  }

  return new AppError(`AI service error: ${msg}`, 502, 'AI_PROVIDER_ERROR');
}

function isRetryableError(err: AppError): boolean {
  return (
    err.code === 'AI_TIMEOUT' ||
    err.code === 'AI_NETWORK_ERROR' ||
    err.code === 'AI_PROVIDER_ERROR'
  );
}

async function callWithTimeoutAndRetry<T>(
  fn: () => Promise<T>,
  operation: string
): Promise<T> {
  let lastErr: AppError | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Gemini API request timed out')),
          AI_TIMEOUT_MS
        );
      });
      try {
        return await Promise.race([fn(), timeoutPromise]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch (rawErr) {
      const mapped = mapGeminiError(rawErr);
      lastErr = mapped;
      logger.warn(`Gemini ${operation} attempt ${attempt + 1} failed`, {
        model: env.GEMINI_MODEL,
        code: mapped.code,
        status: mapped.statusCode,
        message: mapped.message,
      });

      if (attempt < MAX_RETRIES && isRetryableError(mapped)) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        continue;
      }
      throw mapped;
    }
  }

  throw lastErr ?? new AppError('AI request failed', 502, 'AI_PROVIDER_ERROR');
}

async function recordUsage(
  userId: string,
  operation: string,
  result: GeminiGenerationResult
): Promise<void> {
  await repositories.usage.create({
    id: uuidv4(),
    userId,
    operation,
    model: result.model,
    promptTokens: result.promptTokens,
    candidatesTokens: result.candidatesTokens,
    totalTokens: result.totalTokens,
    createdAt: new Date().toISOString(),
  });
}

function parseJsonResponse<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(withoutFences) as T;
  } catch {
    throw new AppError(
      'AI returned an unexpected response format. Please retry.',
      502,
      'AI_PARSE_ERROR'
    );
  }
}

function groupPagesIntoChunks(
  pages: Array<{ pageNumber: number; text: string }>,
  maxChars: number
): Array<{ pageRange: string; text: string }> {
  const groups: Array<{ pageRange: string; text: string }> = [];
  let buf = '';
  let startPage = pages[0]?.pageNumber ?? 1;
  let endPage = startPage;

  for (const p of pages) {
    const entry = `[Page ${p.pageNumber}]\n${p.text.trim()}`;
    if (buf.length + entry.length > maxChars && buf.length > 0) {
      groups.push({
        pageRange: startPage === endPage ? `Page ${startPage}` : `Pages ${startPage}–${endPage}`,
        text: buf.trim(),
      });
      buf = entry;
      startPage = p.pageNumber;
      endPage = p.pageNumber;
    } else {
      if (!buf) startPage = p.pageNumber;
      endPage = p.pageNumber;
      buf = buf ? `${buf}\n\n${entry}` : entry;
    }
  }

  if (buf.trim()) {
    groups.push({
      pageRange: startPage === endPage ? `Page ${startPage}` : `Pages ${startPage}–${endPage}`,
      text: buf.trim(),
    });
  }
  return groups;
}

function splitTextForSummarization(text: string, maxChunkChars: number): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChunkChars) return [cleaned];

  const chunks: string[] = [];
  let start = 0;

  while (start < cleaned.length) {
    let end = Math.min(start + maxChunkChars, cleaned.length);
    if (end < cleaned.length) {
      const lastParagraph = cleaned.lastIndexOf('\n\n', end);
      const lastPeriod = cleaned.lastIndexOf('. ', end);
      const lastNewline = cleaned.lastIndexOf('\n', end);

      if (lastParagraph > start + maxChunkChars * 0.5) {
        end = lastParagraph;
      } else if (lastPeriod > start + maxChunkChars * 0.5) {
        end = lastPeriod + 1;
      } else if (lastNewline > start + maxChunkChars * 0.5) {
        end = lastNewline;
      }
    }

    const slice = cleaned.slice(start, end).trim();
    if (slice) chunks.push(slice);
    start = end;
  }

  return chunks;
}

async function generateText(
  userId: string,
  operation: string,
  prompt: string,
  options?: {
    systemInstruction?: string;
    jsonMode?: boolean;
    jsonSchema?: Record<string, unknown>;
  }
): Promise<GeminiGenerationResult> {
  const client = getClient();

  const result = await callWithTimeoutAndRetry(async () => {
    const interaction = await client.interactions.create({
      model: env.GEMINI_MODEL,
      input: prompt,
      store: false,
      ...(options?.systemInstruction
        ? { system_instruction: options.systemInstruction }
        : {}),
      ...(options?.jsonMode
        ? {
            response_format: {
              type: 'text' as const,
              mime_type: 'application/json' as const,
              ...(options.jsonSchema ? { schema: options.jsonSchema } : {}),
            },
          }
        : {}),
    });

    if (interaction.status === 'failed' || interaction.status === 'cancelled') {
      throw new AppError(
        `Gemini interaction ended with status "${interaction.status}". Please try again.`,
        502,
        'AI_PROVIDER_ERROR'
      );
    }

    const text = interaction.output_text ?? '';
    if (!text.trim()) {
      throw new AppError(
        'Gemini returned an empty response. Please try again.',
        502,
        'AI_EMPTY_RESPONSE'
      );
    }

    const usage = interaction.usage;
    return {
      text,
      model: env.GEMINI_MODEL,
      promptTokens: usage?.total_input_tokens ?? 0,
      candidatesTokens: usage?.total_output_tokens ?? 0,
      totalTokens: usage?.total_tokens ?? 0,
    };
  }, operation);

  await recordUsage(userId, operation, result).catch((e) =>
    logger.warn('Failed to persist AI usage metadata', {
      error: e instanceof Error ? e.message : String(e),
    })
  );

  return result;
}

export const geminiService = {
  isConfigured(): boolean {
    return env.isGeminiConfigured;
  },

  getModel(): string {
    return env.GEMINI_MODEL;
  },

  async generateResponse(params: {
    userId: string;
    question: string;
    retrievedChunks: Array<{
      documentId: string;
      documentTitle: string;
      pageNumber: number;
      content: string;
      score: number;
    }>;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    tone?: 'concise' | 'detailed' | 'academic';
    answerMode?: 'standard' | 'marks' | 'topic_summary';
    marks?: number;
    isGeneralKnowledge?: boolean;
    outputLanguage?: string;
  }): Promise<{
    answer: string;
    followUpQuestions: string[];
    citations: Citation[];
  }> {
    const answerMode = params.answerMode ?? 'standard';
    const marks = params.marks ?? 5;

    let modeInstruction = '';
    if (answerMode === 'marks') {
      const guide =
        marks <= 2
          ? 'Give a concise definition or 2–3 crisp bullet points. No intro/outro.'
          : marks <= 5
          ? 'Give a clear definition followed by 4–5 focused points. No filler.'
          : marks <= 8
          ? 'Give a structured explanation with key points and 1 short example if relevant.'
          : marks <= 12
          ? 'Give a detailed, well-organized answer with clear headings covering all important aspects.'
          : 'Give a comprehensive exam answer with headings, explanations, examples, and a simple text diagram/table where useful.';
      modeInstruction = `EXAM ANSWER MODE (${marks} MARKS):
${guide}
Answer the exact question directly. Avoid unnecessary introductions, conclusions, repetition, or unrelated background.`;
    } else if (answerMode === 'topic_summary') {
      modeInstruction = `COMPLETE TOPIC SUMMARY MODE:
Produce a concise, well-organized summary covering all important concepts, definitions, key points, formulas/steps (if relevant), and brief examples without unnecessary repetition.`;
    } else {
      modeInstruction =
        params.tone === 'concise'
          ? 'Keep answers concise, bulleted, and direct.'
          : params.tone === 'academic'
          ? 'Use rigorous academic precision and structured explanations.'
          : 'Provide clear, well-structured, direct explanations without filler.';
    }

    const groundingInstruction = params.isGeneralKnowledge
      ? 'No specific uploaded document excerpts matched this query. Answer using accurate general knowledge and begin with a brief note: "> *General knowledge answer (not sourced from your uploaded documents).* "'
      : 'Answer ONLY using the provided retrieved knowledge excerpts below. If the excerpts do not contain enough information to answer completely, clearly state what is missing rather than fabricating document-specific facts. Cite sources inline like [Source 1].';

    const contextBlock = params.retrievedChunks
      .map(
        (chunk, idx) =>
          `[Source ${idx + 1}: "${chunk.documentTitle}", Page ${chunk.pageNumber}, Relevance ${(
            chunk.score * 100
          ).toFixed(1)}%]\n${chunk.content}`
      )
      .join('\n\n---\n\n');

    const historyBlock = (params.history ?? [])
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n');

    const langInstruction =
      params.outputLanguage && params.outputLanguage !== 'auto'
        ? `OUTPUT LANGUAGE: Write the entire answer in ${params.outputLanguage}. Preserve technical terms, code, and LaTeX math ($...$ / $$...$$) accurately.`
        : 'OUTPUT LANGUAGE: Match the language of the user question (e.g., Telugu, Hindi, English, or mixed). Preserve LaTeX math ($...$ / $$...$$) accurately.';

    const prompt = `You are KnowledgeOS AI, a concise and accurate study assistant.
${groundingInstruction}
${langInstruction}
RULES:
- Answer the exact question first.
- Avoid unnecessary introductions and conclusions.
- Do not repeat points.
- Use simple, understandable language with headings/bullets when helpful.
- Use LaTeX notation ($...$ or $$...$$) for mathematical formulas and equations.
- Do not invent facts.
${modeInstruction}

${historyBlock ? `RECENT CONVERSATION:\n${historyBlock}\n\n` : ''}${
      contextBlock ? `RETRIEVED KNOWLEDGE EXCERPTS:\n${contextBlock}\n\n` : ''
    }USER QUESTION:
${params.question}

Respond strictly as JSON with this schema:
{
  "answer": "Markdown-formatted answer",
  "followUpQuestions": ["3 insightful follow-up questions"]
}`;

    const res = await generateText(params.userId, 'chat_rag', prompt, {
      jsonMode: true,
      jsonSchema: {
        type: 'object',
        properties: {
          answer: { type: 'string' },
          followUpQuestions: { type: 'array', items: { type: 'string' } },
        },
        required: ['answer', 'followUpQuestions'],
      },
    });

    const parsed = parseJsonResponse<{ answer: string; followUpQuestions?: string[] }>(res.text);

    const citations: Citation[] = params.retrievedChunks.map((c) => ({
      documentId: c.documentId,
      documentTitle: c.documentTitle,
      pageNumber: c.pageNumber,
      excerpt: c.content.slice(0, 220) + (c.content.length > 220 ? '...' : ''),
      score: Number(c.score.toFixed(4)),
    }));

    return {
      answer: parsed.answer,
      followUpQuestions: Array.isArray(parsed.followUpQuestions)
        ? parsed.followUpQuestions.slice(0, 3)
        : [],
      citations,
    };
  },

  async summarizeDocument(params: {
    userId: string;
    title: string;
    text: string;
    pages?: Array<{ pageNumber: number; text: string }>;
    mode?: SummaryMode;
    format?: SummaryFormat;
    detailLevel?: SummaryDetailLevel;
    enhancementMode?: SummaryEnhancementMode;
    includeSections?: string[];
    outputLanguage?: string;
  }): Promise<{
    summary: string;
    keyTakeaways: string[];
    topics: string[];
    coverageReport: Array<{
      sectionTitle: string;
      pageRange: string;
      extracted: boolean;
      generated: boolean;
      includedInDownload: boolean;
      topics: string[];
    }>;
  }> {
    const cleaned = params.text.trim();
    if (!cleaned) {
      throw new AppError(
        'Document contains no readable text to summarize.',
        400,
        'DOCUMENT_EMPTY'
      );
    }

    const mode: SummaryMode = params.mode ?? 'detailed';
    const langRule =
      params.outputLanguage && params.outputLanguage !== 'auto'
        ? `Write all notes and takeaways in ${params.outputLanguage}. Preserve code, formulas (using LaTeX $...$ / $$...$$), and technical terms accurately.`
        : 'Preserve the primary language of the source document (English, Telugu, Hindi, etc.) and keep formulas in LaTeX ($...$ / $$...$$).';

    const formatDirectiveMap: Record<SummaryFormat, string> = {
      detailed_notes:
        'Use numbered headings, subheadings, definitions, clear explanations, examples/code outputs where relevant.',
      paragraphs:
        'Write in well-organized paragraphs under clear headings. Avoid unnecessary bullet lists.',
      bullets:
        'Write concisely in crisp bullet points organized under clear topic headings.',
      definitions_only:
        'Return ONLY accurate definitions of the important terms/concepts from the document. Do NOT include long paragraphs, unrelated examples, or exam questions.',
      qa: 'Format as structured Question-and-Answer pairs covering every important concept.',
      exam_prep:
        'Format as exam-ready notes with definitions, formulas, key points, comparisons, and likely exam questions (2m, 5m, 10m).',
      quick_revision:
        'Format as ultra-scannable last-minute revision bullet points.',
      custom:
        'Follow the user-selected sections and detail level strictly.',
    };

    const enhancementRule =
      params.enhancementMode === 'ai_enhanced'
        ? 'AI-ENHANCED MODE: If a topic in the document is only a heading or short bullet without explanation, expand it accurately with definitions, working, examples, and expected output where helpful. Clearly label **Source Content:** vs **AI-Enhanced Explanation:**.'
        : 'SOURCE-ONLY MODE: Rely strictly on information present in the uploaded document. Do not add external explanations.';

    const detailRule = params.detailLevel
      ? `DETAIL LEVEL: ${params.detailLevel.replace('_', ' ').toUpperCase()}.`
      : '';

    const sectionsRule =
      params.includeSections && params.includeSections.length > 0
        ? `INCLUDE THESE ELEMENTS ONLY: ${params.includeSections.join(', ')}.`
        : '';

    const modeDirectives: Record<SummaryMode, string> = {
      quick:
        'Produce a **Quick Summary**: a crisp 1-2 paragraph overview plus 3-5 essential bullet points. Keep it brief and high-signal.',
      detailed:
        'Produce a **Detailed Summary** organized with clear Markdown headings & subheadings covering Introduction, Main Topics, Key Definitions, Important Concepts, and Examples.',
      exam_prep:
        'Produce an **Exam Preparation Summary** with clear headings covering Definitions, Key Points, Formulas/Syntax, Short Examples, Comparisons (Markdown tables), and Likely Exam Questions (2m, 5m, 10m).',
      chapter_wise:
        'Produce a **Chapter-wise / Section-wise Summary** organizing every major chapter or logical section sequentially with clear headings and concise bullet summaries.',
      complete_notes:
        `Produce **Complete Structured Academic Study Notes** suitable for direct exam study (include only sections relevant to the document content):
# ${params.title}
## 1. Introduction
## 2. Main Topics (use ### 2.1, ### 2.2 subheadings)
## 3. Important Definitions
## 4. Working / Process / Architecture
## 5. Formulas and Mathematical Concepts (use LaTeX $...$ / $$...$$ with variable meanings)
## 6. Advantages and Disadvantages
## 7. Differences and Comparisons (Markdown tables)
## 8. Important Examples & Outputs
## 9. Important Exam Questions (2-mark, 5-mark, 8-mark, 10-mark, 15-mark)
## 10. Quick Revision Points
## 11. Final Takeaways`,
      custom: params.format
        ? formatDirectiveMap[params.format]
        : 'Produce clean, structured Markdown study notes matching the user preferences.',
    };

    const combinedDirectives = [
      modeDirectives[mode],
      params.format && mode !== 'custom' ? formatDirectiveMap[params.format] : '',
      detailRule,
      sectionsRule,
      params.enhancementMode ? enhancementRule : '',
      langRule,
    ]
      .filter(Boolean)
      .join('\n');

      const summarySchema = {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          keyTakeaways: { type: 'array', items: { type: 'string' } },
          topics: { type: 'array', items: { type: 'string' } },
        },
        required: ['summary', 'keyTakeaways', 'topics'],
      };

    // Small/medium documents: summarize directly
    if (cleaned.length <= DIRECT_SUMMARY_CHAR_LIMIT) {
      const prompt = `Summarize the following document titled "${params.title}".
${combinedDirectives}

Extract ALL meaningful topics/subtopics covered in "topics" and return 5-7 clear **keyTakeaways** based strictly on the document text. Do not invent facts outside the document unless AI-ENHANCED MODE is enabled above.

DOCUMENT TEXT:
${cleaned}

Respond strictly as JSON:
{
  "summary": "Formatted Markdown output matching the requested summary style",
  "keyTakeaways": ["takeaway 1", "takeaway 2"],
  "topics": ["Topic 1", "Topic 2"]
}`;

      const res = await generateText(params.userId, 'summarize_document', prompt, {
        jsonMode: true,
        jsonSchema: summarySchema,
      });
      const parsed = parseJsonResponse<{
        summary: string;
        keyTakeaways?: string[];
        topics?: string[];
      }>(res.text);
      const topics = Array.isArray(parsed.topics) ? parsed.topics : [];
      const pageRange =
        params.pages && params.pages.length > 0
          ? params.pages.length === 1
            ? `Page ${params.pages[0].pageNumber}`
            : `Pages ${params.pages[0].pageNumber}–${params.pages[params.pages.length - 1].pageNumber}`
          : 'Full Document';
      return {
        summary: parsed.summary,
        keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways : [],
        topics,
        coverageReport: [
          {
            sectionTitle: params.title,
            pageRange,
            extracted: true,
            generated: Boolean(parsed.summary?.trim()),
            includedInDownload: Boolean(parsed.summary?.trim()),
            topics,
          },
        ],
      };
    }

    // Large documents: Lossless section-by-section assembly (ZERO single-call compression drops!)
    const chunks =
      params.pages && params.pages.length > 0
        ? groupPagesIntoChunks(params.pages, 10_000)
        : splitTextForSummarization(cleaned, 10_000).map((text, idx) => ({
            pageRange: `Part ${idx + 1}`,
            text,
          }));

    logger.info('Running lossless multi-stage document summarization', {
      title: params.title,
      mode,
      totalChars: cleaned.length,
      chunks: chunks.length,
    });

    const sectionMarkdowns: string[] = [];
    const coverageReport: Array<{
      sectionTitle: string;
      pageRange: string;
      extracted: boolean;
      generated: boolean;
      includedInDownload: boolean;
      topics: string[];
    }> = [];
    const topicSet = new Set<string>();
    const orderedTopics: string[] = [];

    const chunkSchema = {
      type: 'object',
      properties: {
        sectionTitle: { type: 'string' },
        topics: { type: 'array', items: { type: 'string' } },
        contentMarkdown: { type: 'string' },
      },
      required: ['sectionTitle', 'topics', 'contentMarkdown'],
    };

    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      const chunkPrompt = `Create a COMPLETE, UNABRIDGED study section for Part ${i + 1} of ${
        chunks.length
      } (${ch.pageRange}) of "${params.title}".
${combinedDirectives}

STRICT COMPLETENESS RULES:
- Preserve EVERY heading, subheading, topic, definition, bullet point, step, formula, comparison, code snippet, and example from the text below.
- Do NOT skip, merge away, or shorten any heading or important point.
- Do NOT invent facts outside the text unless AI-ENHANCED MODE is enabled above.
- List EVERY heading/topic/subtopic covered here in "topics".

SOURCE TEXT (${ch.pageRange}):
${ch.text}

Respond strictly as JSON:
{
  "sectionTitle": "Clear descriptive title for this section",
  "topics": ["Heading 1", "Subheading 1.1"],
  "contentMarkdown": "Complete structured Markdown preserving every heading, subheading, definition, example, and point from this section"
}`;

      const chunkRes = await generateText(params.userId, 'summarize_document_chunk', chunkPrompt, {
        jsonMode: true,
        jsonSchema: chunkSchema,
      });
      const chunkParsed = parseJsonResponse<{
        sectionTitle?: string;
        topics?: string[];
        contentMarkdown?: string;
      }>(chunkRes.text);

      const chunkTopics: string[] = [];
      for (const t of Array.isArray(chunkParsed.topics) ? chunkParsed.topics : []) {
        const clean = t.trim();
        if (!clean) continue;
        chunkTopics.push(clean);
        const key = clean.toLowerCase();
        if (!topicSet.has(key)) {
          topicSet.add(key);
          orderedTopics.push(clean);
        }
      }

      const title = chunkParsed.sectionTitle?.trim() || `Part ${i + 1}`;
      const body = (chunkParsed.contentMarkdown ?? '').trim();
      sectionMarkdowns.push(`## ${i + 1}. ${title} (${ch.pageRange})\n\n${body}`);
      coverageReport.push({
        sectionTitle: title,
        pageRange: ch.pageRange,
        extracted: true,
        generated: body.length > 0,
        includedInDownload: body.length > 0,
        topics: chunkTopics,
      });
    }

    // For QUICK summary, synthesize into one concise whole-document overview
    if (mode === 'quick') {
      const perSectionBudget = Math.max(800, Math.floor(32_000 / Math.max(chunks.length, 1)));
      const balancedDigest = sectionMarkdowns
        .map((sec) => (sec.length > perSectionBudget ? `${sec.slice(0, perSectionBudget)}\n...` : sec))
        .join('\n\n');

      const quickPrompt = `Create a crisp **Quick Summary** covering ALL ${chunks.length} sections of "${params.title}".
Cover the main ideas from EVERY section (from start to end, not just the introduction) and return 6-8 keyTakeaways.

TOPIC CHECKLIST:
${orderedTopics.map((t, idx) => `${idx + 1}. ${t}`).join('\n')}

SECTION NOTES:
${balancedDigest}

Respond strictly as JSON:
{
  "summary": "Concise Quick Summary covering the entire document",
  "keyTakeaways": ["takeaway 1", "takeaway 2"],
  "topics": ["Topic 1", "Topic 2"]
}`;
      const quickRes = await generateText(params.userId, 'summarize_document', quickPrompt, {
        jsonMode: true,
        jsonSchema: summarySchema,
      });
      const quickParsed = parseJsonResponse<{
        summary: string;
        keyTakeaways?: string[];
      }>(quickRes.text);
      return {
        summary: quickParsed.summary ?? sectionMarkdowns.join('\n\n'),
        keyTakeaways: Array.isArray(quickParsed.keyTakeaways) ? quickParsed.keyTakeaways : [],
        topics: orderedTopics,
        coverageReport,
      };
    }

    // For Detailed, Exam Prep, Chapter-wise, Complete Notes, and Custom:
    // Assemble LOSSLESSLY — every section, heading, subheading, definition, example & point preserved!
    const tocLines = orderedTopics.map((t) => `- ${t}`).join('\n');
    const overviewHeader = `# ${params.title}\n\n## Table of Contents (${orderedTopics.length} Topics Covered)\n\n${tocLines}\n\n---`;
    const assembledSummary = `${overviewHeader}\n\n${sectionMarkdowns.join('\n\n---\n\n')}`;

    // Generate concise document-wide Key Takeaways without touching the full assembled body!
    const takeawaysPrompt = `Based on this complete topic list and document title "${params.title}", generate 8-12 concise, high-value Key Takeaways spanning the entire document from start to end.

TOPICS COVERED:
${orderedTopics.slice(0, 120).map((t, i) => `${i + 1}. ${t}`).join('\n')}

Respond strictly as JSON:
{
  "keyTakeaways": ["takeaway 1", "takeaway 2"]
}`;
    const tkRes = await generateText(params.userId, 'summarize_document_takeaways', takeawaysPrompt, {
      jsonMode: true,
      jsonSchema: {
        type: 'object',
        properties: {
          keyTakeaways: { type: 'array', items: { type: 'string' } },
        },
        required: ['keyTakeaways'],
      },
    });
    const tkParsed = parseJsonResponse<{ keyTakeaways?: string[] }>(tkRes.text);

    return {
      summary: assembledSummary,
      keyTakeaways: Array.isArray(tkParsed.keyTakeaways) ? tkParsed.keyTakeaways : [],
      topics: orderedTopics,
      coverageReport,
    };
  },

  async explainConcept(params: {
    userId: string;
    concept: string;
    context?: string;
    level?: 'beginner' | 'intermediate' | 'advanced';
  }): Promise<{ explanation: string; analogies: string[]; relatedTopics: string[] }> {
    const prompt = `Explain the concept "${params.concept}" at a ${params.level || 'intermediate'} level.
${params.context ? `Use this user knowledge context where relevant:\n${params.context.slice(0, 8000)}\n` : ''}
Respond strictly as JSON:
{
  "explanation": "Clear Markdown explanation with structured headings or bullets",
  "analogies": ["1-2 helpful analogies or examples"],
  "relatedTopics": ["3-5 related concepts"]
}`;

    const res = await generateText(params.userId, 'explain_concept', prompt, {
      jsonMode: true,
      jsonSchema: {
        type: 'object',
        properties: {
          explanation: { type: 'string' },
          analogies: { type: 'array', items: { type: 'string' } },
          relatedTopics: { type: 'array', items: { type: 'string' } },
        },
        required: ['explanation', 'analogies', 'relatedTopics'],
      },
    });
    const parsed = parseJsonResponse<{
      explanation: string;
      analogies?: string[];
      relatedTopics?: string[];
    }>(res.text);
    return {
      explanation: parsed.explanation,
      analogies: Array.isArray(parsed.analogies) ? parsed.analogies : [],
      relatedTopics: Array.isArray(parsed.relatedTopics) ? parsed.relatedTopics : [],
    };
  },

  async generateQuiz(params: {
    userId: string;
    topic: string;
    difficulty: DifficultyLevel;
    questionCount: number;
    sourceText: string;
    excludeQuestions?: string[];
    coveredTopics?: string[];
    sectionOffset?: number;
  }): Promise<GeneratedQuizQuestion[]> {
    const targetCount = Math.max(1, Math.min(40, params.questionCount));
    const batchSize = 10;
    const maxAttempts = Math.ceil(targetCount / batchSize) + 4;
    const sourceSections = splitTextForSummarization(params.sourceText, 12_000);

    if (sourceSections.length === 0) {
      throw new AppError(
        'The selected source does not contain enough readable text to generate quiz questions.',
        400,
        'NO_SOURCE_CONTENT'
      );
    }

    const accepted: GeneratedQuizQuestion[] = [];
    const seenQuestions: string[] = [...(params.excludeQuestions ?? [])];
    const startOffset = (params.sectionOffset ?? 0) % sourceSections.length;
    const coveredTopicList = (params.coveredTopics ?? []).slice(-40);

    const quizSchema = {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string' },
              topic: { type: 'string' },
              question: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
              correctAnswer: { type: 'string' },
              explanation: { type: 'string' },
            },
            required: ['type', 'topic', 'question', 'correctAnswer', 'explanation'],
          },
        },
      },
      required: ['questions'],
    };

    for (let attempt = 0; attempt < maxAttempts && accepted.length < targetCount; attempt++) {
      const remaining = targetCount - accepted.length;
      const askCount = Math.min(batchSize, remaining + 3); // buffer to absorb filtered duplicates
      const sectionIndex = (startOffset + attempt) % sourceSections.length;
      const sectionText = sourceSections[sectionIndex];
      const avoidBlock = seenQuestions.slice(-100);

      const prompt = `Generate ${askCount} GENUINELY UNIQUE, non-repetitive ${params.difficulty} difficulty quiz questions strictly grounded in the study material below.
Distribute questions across DIFFERENT subtopics, concepts, and cognitive styles (conceptual, application, scenario, definition, comparison, reasoning).
Use a varied mix of question types: "mcq" (4 distinct plausible options), "true_false" (options ["True", "False"]), and "fill_blank" (empty options array, short exact answer).
Do NOT repeat, paraphrase, or ask about the exact same fact as any question listed in "QUESTIONS TO AVOID".
${
  coveredTopicList.length > 0
    ? `PREFER UNSEEN SUBTOPICS (already tested previously: ${coveredTopicList.join(', ')}).\n`
    : ''
}
TOPIC: ${params.topic}
SECTION: ${sectionIndex + 1} of ${sourceSections.length}

${
  avoidBlock.length > 0
    ? `QUESTIONS TO AVOID (never repeat or merely rephrase these):\n${avoidBlock
        .map((q, idx) => `${idx + 1}. ${q}`)
        .join('\n')}\n\n`
    : ''
}STUDY MATERIAL:
${sectionText}

Respond strictly as JSON:
{
  "questions": [
    {
      "type": "mcq" | "true_false" | "fill_blank",
      "topic": "Specific sub-topic name",
      "question": "Question text (for fill_blank include _____)",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Exact matching string",
      "explanation": "Why this answer is correct based on the study material"
    }
  ]
}`;

      const res = await generateText(params.userId, 'generate_quiz', prompt, {
        jsonMode: true,
        jsonSchema: quizSchema,
      });
      const parsed = parseJsonResponse<{ questions?: GeneratedQuizQuestion[] }>(res.text);
      const candidates = Array.isArray(parsed.questions) ? parsed.questions : [];

      for (const candidate of candidates) {
        if (accepted.length >= targetCount) break;
        if (!candidate?.question?.trim() || !candidate?.correctAnswer?.trim()) continue;
        if (isDuplicateText(candidate.question, seenQuestions, 0.52)) continue;

        const normalizedType: QuestionType =
          candidate.type === 'true_false' || candidate.type === 'fill_blank'
            ? candidate.type
            : 'mcq';

        accepted.push({
          type: normalizedType,
          topic: candidate.topic?.trim() || params.topic,
          question: candidate.question.trim(),
          options:
            normalizedType === 'fill_blank'
              ? undefined
              : normalizedType === 'true_false'
              ? ['True', 'False']
              : candidate.options,
          correctAnswer: candidate.correctAnswer.trim(),
          explanation: candidate.explanation?.trim() || '',
        });
        seenQuestions.push(candidate.question.trim());
      }
    }

    if (accepted.length === 0) {
      throw new AppError(
        'Could not generate any new unique quiz questions from the selected source. Try selecting additional documents or a different topic.',
        400,
        'INSUFFICIENT_DISTINCT_CONTENT'
      );
    }

    if (accepted.length < targetCount) {
      throw new AppError(
        `Only ${accepted.length} unique new questions could be generated from this source (requested ${targetCount}). Choose a smaller count or select more documents.`,
        400,
        'INSUFFICIENT_DISTINCT_CONTENT'
      );
    }

    return accepted;
  },

  async generateFlashcards(params: {
    userId: string;
    topic: string;
    count: number;
    difficulty?: DifficultyLevel;
    coverageMode?: 'key_concepts' | 'comprehensive';
    sourceText: string;
    excludeFronts?: string[];
  }): Promise<GeneratedFlashcardItem[]> {
    const targetCount = Math.max(1, Math.min(30, params.count));
    const difficulty = params.difficulty ?? 'medium';
    const coverageInstruction =
      params.coverageMode === 'key_concepts'
        ? 'Focus strictly on the highest-priority core concepts and essential definitions.'
        : 'Cover comprehensively: definitions, core concepts, formulas, terminology, comparisons/differences, processes/steps, examples, advantages/disadvantages, and exam-testable facts.';
    const batchSize = 10;
    const maxAttempts = Math.ceil(targetCount / batchSize) + 3;
    const sourceSections = splitTextForSummarization(params.sourceText, 18_000);

    if (sourceSections.length === 0) {
      throw new AppError(
        'The selected source does not contain enough readable text to generate flashcards.',
        400,
        'NO_SOURCE_CONTENT'
      );
    }

    const accepted: GeneratedFlashcardItem[] = [];
    const seenFronts: string[] = [...(params.excludeFronts ?? [])];

    const flashcardSchema = {
      type: 'object',
      properties: {
        flashcards: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              front: { type: 'string' },
              back: { type: 'string' },
              topic: { type: 'string' },
            },
            required: ['front', 'back', 'topic'],
          },
        },
      },
      required: ['flashcards'],
    };

    for (let attempt = 0; attempt < maxAttempts && accepted.length < targetCount; attempt++) {
      const remaining = targetCount - accepted.length;
      const askCount = Math.min(batchSize, remaining + 2);
      const sectionIndex = attempt % sourceSections.length;
      const sectionText = sourceSections[sectionIndex];
      const avoidBlock = seenFronts.slice(-50);

      const prompt = `Create ${askCount} UNIQUE, ${difficulty}-difficulty high-retention study flashcards strictly from the material below.
${coverageInstruction}
Do NOT repeat or merely rephrase any flashcard prompt listed in "CARDS TO AVOID".

TOPIC: ${params.topic}
SECTION: ${sectionIndex + 1} of ${sourceSections.length}

${
  avoidBlock.length > 0
    ? `CARDS TO AVOID (do not repeat or paraphrase these):\n${avoidBlock
        .map((q, idx) => `${idx + 1}. ${q}`)
        .join('\n')}\n\n`
    : ''
}MATERIAL:
${sectionText}

Respond strictly as JSON:
{
  "flashcards": [
    {
      "front": "Concise question or prompt",
      "back": "Clear, accurate answer",
      "topic": "Specific sub-topic"
    }
  ]
}`;

      const res = await generateText(params.userId, 'generate_flashcards', prompt, {
        jsonMode: true,
        jsonSchema: flashcardSchema,
      });
      const parsed = parseJsonResponse<{ flashcards?: GeneratedFlashcardItem[] }>(res.text);
      const candidates = Array.isArray(parsed.flashcards) ? parsed.flashcards : [];

      for (const candidate of candidates) {
        if (accepted.length >= targetCount) break;
        if (!candidate?.front?.trim() || !candidate?.back?.trim()) continue;
        if (isDuplicateText(candidate.front, seenFronts, 0.62)) continue;

        accepted.push({
          front: candidate.front.trim(),
          back: candidate.back.trim(),
          topic: candidate.topic?.trim() || params.topic,
        });
        seenFronts.push(candidate.front.trim());
      }
    }

    if (accepted.length === 0) {
      throw new AppError(
        'Could not generate any new unique flashcards from the selected source. Try selecting additional documents or a different topic.',
        400,
        'INSUFFICIENT_DISTINCT_CONTENT'
      );
    }

    if (accepted.length < targetCount) {
      throw new AppError(
        `Only ${accepted.length} unique new flashcards could be generated from this source (requested ${targetCount}). Choose a smaller count or select more documents.`,
        400,
        'INSUFFICIENT_DISTINCT_CONTENT'
      );
    }

    return accepted;
  },

  async compareDocuments(params: {
    userId: string;
    docA: { title: string; text: string };
    docB: { title: string; text: string };
    focusQuestion?: string;
  }): Promise<{
    comparisonMarkdown: string;
    similarities: string[];
    differences: string[];
  }> {
    const prompt = `Compare the two documents below${
      params.focusQuestion ? ` with a focus on: "${params.focusQuestion}"` : ''
    }.

DOCUMENT A (${params.docA.title}):
${params.docA.text.slice(0, 14_000)}

DOCUMENT B (${params.docB.title}):
${params.docB.text.slice(0, 14_000)}

Respond strictly as JSON:
{
  "comparisonMarkdown": "Detailed Markdown comparison",
  "similarities": ["Key similarity 1"],
  "differences": ["Key difference 1"]
}`;

    const res = await generateText(params.userId, 'compare_documents', prompt, {
      jsonMode: true,
    });
    const parsed = parseJsonResponse<{
      comparisonMarkdown: string;
      similarities?: string[];
      differences?: string[];
    }>(res.text);
    return {
      comparisonMarkdown: parsed.comparisonMarkdown,
      similarities: Array.isArray(parsed.similarities) ? parsed.similarities : [],
      differences: Array.isArray(parsed.differences) ? parsed.differences : [],
    };
  },

  async extractConcepts(params: {
    userId: string;
    documentTitle: string;
    text: string;
  }): Promise<ExtractedConceptResult> {
    const sections = splitTextForSummarization(params.text, 20_000).slice(0, 4);
    const conceptMap = new Map<
      string,
      { label: string; description: string; category: string; importance: number }
    >();
    const allRels: Array<{ source: string; target: string; relation: string }> = [];

    const conceptSchema = {
      type: 'object',
      properties: {
        concepts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              description: { type: 'string' },
              category: { type: 'string' },
              importance: { type: 'number' },
            },
            required: ['label', 'description', 'category', 'importance'],
          },
        },
        relationships: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              source: { type: 'string' },
              target: { type: 'string' },
              relation: { type: 'string' },
            },
            required: ['source', 'target', 'relation'],
          },
        },
      },
      required: ['concepts', 'relationships'],
    };

    for (let i = 0; i < sections.length; i++) {
      const prompt = `Extract the important knowledge concepts and meaningful relationships from section ${
        i + 1
      } of ${sections.length} of the document "${params.documentTitle}".
Include main topics (importance 5), subtopics (importance 3-4), and key definitions/algorithms/formulas (importance 2-3).
Extract between 6 and 16 distinct concepts and directed relationships using clear verbs like "is a type of", "part of", "depends on", "used in", "example of", "prerequisite of", "derived from".
Avoid generic filler words or duplicate concepts.

SECTION TEXT:
${sections[i]}

Respond strictly as JSON:
{
  "concepts": [
    {
      "label": "Short Concept Name (2-4 words)",
      "description": "1-2 sentence definition grounded in the document",
      "category": "Main Topic | Subtopic | Definition | Algorithm | Formula | Process | Architecture",
      "importance": 1-5
    }
  ],
  "relationships": [
    {
      "source": "Exact label of source concept",
      "target": "Exact label of target concept",
      "relation": "is a type of | part of | depends on | used in | example of | prerequisite of | related to"
    }
  ]
}`;

      const res = await generateText(params.userId, 'extract_concepts', prompt, {
        jsonMode: true,
        jsonSchema: conceptSchema,
      });
      const parsed = parseJsonResponse<ExtractedConceptResult>(res.text);

      for (const c of Array.isArray(parsed.concepts) ? parsed.concepts : []) {
        const label = c.label?.trim();
        if (!label) continue;
        const key = label.toLowerCase();
        const existing = conceptMap.get(key);
        const importance = Math.max(1, Math.min(5, Number(c.importance) || 3));
        if (!existing || importance > existing.importance) {
          conceptMap.set(key, {
            label,
            description: c.description?.trim() || existing?.description || '',
            category: c.category?.trim() || existing?.category || 'Subtopic',
            importance,
          });
        }
      }

      for (const r of Array.isArray(parsed.relationships) ? parsed.relationships : []) {
        if (r.source?.trim() && r.target?.trim()) {
          allRels.push({
            source: r.source.trim(),
            target: r.target.trim(),
            relation: r.relation?.trim() || 'related to',
          });
        }
      }
    }

    // Deduplicate edges
    const seenEdges = new Set<string>();
    const uniqueRels = allRels.filter((r) => {
      const k = `${r.source.toLowerCase()}->${r.target.toLowerCase()}:${r.relation.toLowerCase()}`;
      if (seenEdges.has(k) || r.source.toLowerCase() === r.target.toLowerCase()) return false;
      seenEdges.add(k);
      return true;
    });

    return {
      concepts: Array.from(conceptMap.values()),
      relationships: uniqueRels,
    };
  },

  async generateLastMinuteNotes(params: {
    userId: string;
    topic: string;
    query?: string;
    sourceText?: string;
  }): Promise<{ title: string; contentMarkdown: string }> {
    const sourceBlock = params.sourceText
      ? `REFERENCE MATERIAL (prioritize strictly):\n${params.sourceText.slice(0, 26_000)}\n\n`
      : '';
    const queryLine = params.query ? `SPECIFIC QUESTION / FOCUS: ${params.query}\n` : '';

    const prompt = `Create concise, exam-ready **Last-Minute Revision Notes** in clean Markdown for the topic below.
${sourceBlock}${queryLine}TOPIC: ${params.topic}

Structure the Markdown clearly with these sections (include only sections that apply):
- **Quick Definition**
- **Key Concepts & Important Points** (bulleted, scannable)
- **Key Terms / Terminology**
- **Comparison Table** (if comparing concepts, use a Markdown table)
- **Formulas / Syntax / Steps** (if applicable)
- **Short Examples**
- **Exam Reminders**
- **Quick Recap**

Respond strictly as JSON:
{
  "title": "Concise title for the revision sheet",
  "contentMarkdown": "Full formatted Markdown revision notes"
}`;

    const res = await generateText(params.userId, 'last_minute_notes', prompt, {
      jsonMode: true,
      jsonSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          contentMarkdown: { type: 'string' },
        },
        required: ['title', 'contentMarkdown'],
      },
    });
    const parsed = parseJsonResponse<{ title: string; contentMarkdown: string }>(res.text);
    return {
      title: parsed.title?.trim() || `${params.topic} — Last-Minute Notes`,
      contentMarkdown: parsed.contentMarkdown?.trim() || '',
    };
  },

  async generateRevisionPlan(params: {
    userId: string;
    goal: string;
    topic: string;
    days: number;
    sourceText?: string;
  }): Promise<{
    planTitle: string;
    tasks: Array<{
      dayOffset: number;
      title: string;
      topic: string;
      description: string;
      priority: 'low' | 'medium' | 'high';
      difficulty: DifficultyLevel;
    }>;
  }> {
    const sourceBlock = params.sourceText
      ? `SOURCE MATERIAL EXCERPT:\n${params.sourceText.slice(0, 20_000)}\n\n`
      : '';

    const prompt = `Create a practical, day-wise revision schedule spanning ${params.days} day(s) for the following goal.
${sourceBlock}GOAL: ${params.goal}
PRIMARY TOPIC: ${params.topic}

Generate between ${Math.min(Math.max(params.days, 2), 12)} focused, actionable revision tasks distributed across dayOffset values from 0 (today) to ${Math.max(0, params.days - 1)}.
Each task description should briefly list key concepts to revise and a concrete study action (e.g. practice quiz, flashcard recall, summary review).

Respond strictly as JSON:
{
  "planTitle": "Short title for the revision plan",
  "tasks": [
    {
      "dayOffset": 0,
      "title": "Day 1: Specific task title",
      "topic": "Specific sub-topic",
      "description": "Concrete revision focus and practice action",
      "priority": "high" | "medium" | "low",
      "difficulty": "easy" | "medium" | "hard"
    }
  ]
}`;

    const res = await generateText(params.userId, 'revision_plan', prompt, {
      jsonMode: true,
      jsonSchema: {
        type: 'object',
        properties: {
          planTitle: { type: 'string' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                dayOffset: { type: 'number' },
                title: { type: 'string' },
                topic: { type: 'string' },
                description: { type: 'string' },
                priority: { type: 'string' },
                difficulty: { type: 'string' },
              },
              required: ['dayOffset', 'title', 'topic', 'description', 'priority', 'difficulty'],
            },
          },
        },
        required: ['planTitle', 'tasks'],
      },
    });

    const parsed = parseJsonResponse<{
      planTitle?: string;
      tasks?: Array<{
        dayOffset: number;
        title: string;
        topic: string;
        description: string;
        priority: string;
        difficulty: string;
      }>;
    }>(res.text);

    const tasks = (Array.isArray(parsed.tasks) ? parsed.tasks : []).map((t) => ({
      dayOffset: Math.max(0, Math.min(params.days - 1, Math.floor(Number(t.dayOffset) || 0))),
      title: t.title?.trim() || 'Revision Session',
      topic: t.topic?.trim() || params.topic,
      description: t.description?.trim() || '',
      priority: (t.priority === 'high' || t.priority === 'low' ? t.priority : 'medium') as
        | 'low'
        | 'medium'
        | 'high',
      difficulty: (t.difficulty === 'easy' || t.difficulty === 'hard'
        ? t.difficulty
        : 'medium') as DifficultyLevel,
    }));

    return {
      planTitle: parsed.planTitle?.trim() || `${params.days}-Day Revision Plan`,
      tasks,
    };
  },

  async generateStudyRoadmap(params: {
    userId: string;
    goal: string;
    subject: string;
    currentLevel: string;
    targetLevel: string;
    days: number;
    dailyHours: number;
    language: string;
    availableDocs?: string[];
  }): Promise<{
    title: string;
    tasks: Array<{
      dayNumber: number;
      weekNumber: number;
      title: string;
      topic: string;
      description: string;
      prerequisites: string[];
      exercise: string;
      estimatedMinutes: number;
    }>;
  }> {
    const docsNote =
      params.availableDocs && params.availableDocs.length > 0
        ? `USER'S UPLOADED DOCUMENTS (reference where relevant): ${params.availableDocs.join(', ')}\n`
        : '';

    const prompt = `Create a structured, realistic learning roadmap in ${params.language}.
GOAL: ${params.goal}
SUBJECT: ${params.subject}
CURRENT LEVEL: ${params.currentLevel}
TARGET LEVEL: ${params.targetLevel}
DURATION: ${params.days} day(s), ${params.dailyHours} hour(s)/day
${docsNote}
Break the goal into logical topics in prerequisite order with up to ${Math.min(params.days, 21)} concrete daily milestones.
Each task should include a practical exercise and estimated minutes.

Respond strictly as JSON:
{
  "title": "Concise roadmap title",
  "tasks": [
    {
      "dayNumber": 1,
      "weekNumber": 1,
      "title": "Milestone title",
      "topic": "Core topic",
      "description": "What to learn and revise",
      "prerequisites": ["optional prior topic"],
      "exercise": "Practical coding/practice exercise or quiz idea",
      "estimatedMinutes": 60
    }
  ]
}`;

    const res = await generateText(params.userId, 'study_roadmap', prompt, {
      jsonMode: true,
      jsonSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                dayNumber: { type: 'number' },
                weekNumber: { type: 'number' },
                title: { type: 'string' },
                topic: { type: 'string' },
                description: { type: 'string' },
                prerequisites: { type: 'array', items: { type: 'string' } },
                exercise: { type: 'string' },
                estimatedMinutes: { type: 'number' },
              },
              required: ['dayNumber', 'weekNumber', 'title', 'topic', 'description', 'estimatedMinutes'],
            },
          },
        },
        required: ['title', 'tasks'],
      },
    });

    const parsed = parseJsonResponse<{
      title?: string;
      tasks?: Array<{
        dayNumber: number;
        weekNumber: number;
        title: string;
        topic: string;
        description: string;
        prerequisites?: string[];
        exercise?: string;
        estimatedMinutes: number;
      }>;
    }>(res.text);

    return {
      title: parsed.title?.trim() || `${params.subject} Study Roadmap`,
      tasks: (Array.isArray(parsed.tasks) ? parsed.tasks : []).map((t, idx) => {
        const day = Math.max(1, Math.min(params.days, Math.floor(Number(t.dayNumber) || idx + 1)));
        return {
          dayNumber: day,
          weekNumber: Math.max(1, Math.ceil(day / 7)),
          title: t.title?.trim() || `Day ${day} Milestone`,
          topic: t.topic?.trim() || params.subject,
          description: t.description?.trim() || '',
          prerequisites: Array.isArray(t.prerequisites) ? t.prerequisites : [],
          exercise: t.exercise?.trim() || '',
          estimatedMinutes: Math.max(10, Math.min(480, Math.floor(Number(t.estimatedMinutes) || 45))),
        };
      }),
    };
  },

  async analyzeImageWithGemini(params: {
    userId: string;
    fileName: string;
    mimeType: string;
    base64Data: string;
  }): Promise<{
    description: string;
    extractedText: string;
    diagramExplanation: string;
    concepts: string[];
    studyNotes: string;
  }> {
    const client = getClient();
    const result = await callWithTimeoutAndRetry(async () => {
      const interaction = await client.interactions.create({
        model: env.GEMINI_MODEL,
        store: false,
        input: [
          {
            type: 'image',
            data: params.base64Data,
            mime_type: params.mimeType as 'image/png' | 'image/jpeg' | 'image/webp',
          },
          {
            type: 'text',
            text: `Analyze this uploaded educational image ("${params.fileName}").
1. Extract ALL clearly readable visible text (OCR) faithfully. Do NOT fabricate unreadable text; note if any handwriting/section is unclear.
2. Describe the image concisely.
3. Explain any diagrams, charts, tables, code, or equations step-by-step.
4. List key concepts visible in the image.
5. Produce concise structured Markdown study notes.

Respond strictly as JSON:
{
  "description": "Concise description of the image",
  "extractedText": "Verbatim readable text from the image (or note if unclear)",
  "diagramExplanation": "Explanation of any diagram/equation/table (empty if none)",
  "concepts": ["concept 1", "concept 2"],
  "studyNotes": "Markdown study notes grounded in the image"
}`,
          },
        ],
        response_format: {
          type: 'text' as const,
          mime_type: 'application/json' as const,
          schema: {
            type: 'object',
            properties: {
              description: { type: 'string' },
              extractedText: { type: 'string' },
              diagramExplanation: { type: 'string' },
              concepts: { type: 'array', items: { type: 'string' } },
              studyNotes: { type: 'string' },
            },
            required: ['description', 'extractedText', 'diagramExplanation', 'concepts', 'studyNotes'],
          },
        },
      });

      const text = interaction.output_text ?? '';
      if (!text.trim()) {
        throw new AppError('Gemini returned an empty image analysis.', 502, 'AI_EMPTY_RESPONSE');
      }
      return {
        text,
        model: env.GEMINI_MODEL,
        promptTokens: interaction.usage?.total_input_tokens ?? 0,
        candidatesTokens: interaction.usage?.total_output_tokens ?? 0,
        totalTokens: interaction.usage?.total_tokens ?? 0,
      };
    }, 'analyze_image');

    await recordUsage(params.userId, 'analyze_image', result).catch(() => undefined);
    const parsed = parseJsonResponse<{
      description?: string;
      extractedText?: string;
      diagramExplanation?: string;
      concepts?: string[];
      studyNotes?: string;
    }>(result.text);

    return {
      description: parsed.description?.trim() || '',
      extractedText: parsed.extractedText?.trim() || '',
      diagramExplanation: parsed.diagramExplanation?.trim() || '',
      concepts: Array.isArray(parsed.concepts) ? parsed.concepts : [],
      studyNotes: parsed.studyNotes?.trim() || '',
    };
  },
};
