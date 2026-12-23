import { repositories } from '../../repositories/index.js';
import { Citation } from '../../types/models.js';
import { geminiService } from '../ai/gemini.service.js';
import { cosineSimilarity, embeddingProvider } from '../embeddings/embedding.service.js';

export interface RetrievedChunk {
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  content: string;
  score: number;
}

export async function retrieveRelevantChunks(params: {
  userId: string;
  query: string;
  documentIds?: string[];
  topK?: number;
  minScore?: number;
}): Promise<RetrievedChunk[]> {
  const topK = params.topK ?? 6;
  const minScore = params.minScore ?? 0.12;

  const [chunks, docs] = await Promise.all([
    repositories.chunks.findByUser(params.userId, params.documentIds),
    repositories.documents.findByUser(params.userId),
  ]);

  if (chunks.length === 0) return [];

  const docMap = new Map(docs.map((d) => [d.id, d]));
  const queryEmbedding = await embeddingProvider.embedText(params.query);

  const scored = chunks
    .map((chunk) => {
      const doc = docMap.get(chunk.documentId);
      if (!doc || doc.status !== 'Completed') return null;
      const score = cosineSimilarity(queryEmbedding, chunk.embedding);
      return {
        documentId: chunk.documentId,
        documentTitle: doc.title,
        pageNumber: chunk.pageNumber,
        content: chunk.content,
        score,
      };
    })
    .filter((item): item is RetrievedChunk => item !== null && item.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored;
}

export async function answerWithRag(params: {
  userId: string;
  question: string;
  documentIds?: string[];
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  answerMode?: 'standard' | 'marks' | 'topic_summary';
  marks?: number;
}): Promise<{
  answer: string;
  citations: Citation[];
  followUpQuestions: string[];
}> {
  const settings = await repositories.settings.getByUser(params.userId);
  const maxCitations = settings.aiMaxCitations || 5;
  const hasExplicitDocs = Boolean(params.documentIds && params.documentIds.length > 0);

  const retrieved = await retrieveRelevantChunks({
    userId: params.userId,
    query: params.question,
    documentIds: params.documentIds,
    topK: maxCitations,
    minScore: 0.1,
  });

  if (retrieved.length === 0) {
    // If the user explicitly scoped to specific documents and nothing matched, report clearly
    if (hasExplicitDocs) {
      return {
        answer:
          'The selected document(s) do not contain enough relevant information to answer this question. Try selecting additional documents or unchecking document selection for a general answer.',
        citations: [],
        followUpQuestions: [
          'Which topics are covered in the selected document?',
          'Would you like a general knowledge answer instead?',
        ],
      };
    }

    // No documents selected and none matched: allow general Gemini answer clearly flagged
    return geminiService.generateResponse({
      userId: params.userId,
      question: params.question,
      retrievedChunks: [],
      history: params.history,
      tone: settings.aiPreferredTone,
      answerMode: params.answerMode,
      marks: params.marks,
      isGeneralKnowledge: true,
      outputLanguage: settings.aiResponseLanguage,
    });
  }

  return geminiService.generateResponse({
    userId: params.userId,
    question: params.question,
    retrievedChunks: retrieved,
    history: params.history,
    tone: settings.aiPreferredTone,
    answerMode: params.answerMode,
    marks: params.marks,
    isGeneralKnowledge: false,
    outputLanguage: settings.aiResponseLanguage,
  });
}
