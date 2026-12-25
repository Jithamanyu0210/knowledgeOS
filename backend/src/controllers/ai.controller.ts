import { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { repositories } from '../repositories/index.js';
import { geminiService } from '../services/ai/gemini.service.js';
import { getProcessedDocumentText } from '../services/documents/processor.service.js';
import { generateStudyPdfBuffer } from '../services/documents/pdfExport.service.js';
import { extractAndSaveDocumentConcepts } from '../services/graph/graph.service.js';
import { answerWithRag, retrieveRelevantChunks } from '../services/rag/rag.service.js';
import { ChatMessage, Flashcard, QuizQuestion, SummaryMode } from '../types/models.js';
import { AppError } from '../utils/errors.js';
import { getParam } from '../utils/params.js';

export async function listConversations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const conversations = await repositories.conversations.findByUser(req.user!.id);
    res.status(200).json({ success: true, data: { conversations } });
  } catch (err) {
    next(err);
  }
}

export async function getConversation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const conversation = await repositories.conversations.findById(getParam(req), req.user!.id);
    if (!conversation) {
      throw new AppError('Conversation not found', 404, 'CONVERSATION_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { conversation } });
  } catch (err) {
    next(err);
  }
}

export async function renameConversation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const updated = await repositories.conversations.update(getParam(req), req.user!.id, {
      title: req.body.title,
    });
    if (!updated) {
      throw new AppError('Conversation not found', 404, 'CONVERSATION_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { conversation: updated } });
  } catch (err) {
    next(err);
  }
}

export async function deleteConversation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const deleted = await repositories.conversations.delete(getParam(req), req.user!.id);
    if (!deleted) {
      throw new AppError('Conversation not found', 404, 'CONVERSATION_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { message: 'Conversation deleted' } });
  } catch (err) {
    next(err);
  }
}

export async function chat(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const { conversationId, message, documentIds, answerMode, marks } = req.body as {
      conversationId?: string;
      message: string;
      documentIds?: string[];
      answerMode?: 'standard' | 'marks' | 'topic_summary';
      marks?: number;
    };

    const now = new Date().toISOString();
    let conversation = conversationId
      ? await repositories.conversations.findById(conversationId, userId)
      : null;

    if (conversationId && !conversation) {
      throw new AppError('Conversation not found', 404, 'CONVERSATION_NOT_FOUND');
    }

    const activeDocIds =
      documentIds && documentIds.length > 0 ? documentIds : conversation?.documentIds ?? [];

    const userMsg: ChatMessage = {
      id: uuidv4(),
      role: 'user',
      content: message,
      createdAt: now,
    };

    const ragResult = await answerWithRag({
      userId,
      question: message,
      documentIds: activeDocIds.length > 0 ? activeDocIds : undefined,
      history: (conversation?.messages ?? []).map((m) => ({
        role: m.role,
        content: m.content,
      })),
      answerMode,
      marks,
    });

    const assistantMsg: ChatMessage = {
      id: uuidv4(),
      role: 'assistant',
      content: ragResult.answer,
      citations: ragResult.citations,
      followUpQuestions: ragResult.followUpQuestions,
      createdAt: new Date().toISOString(),
    };

    if (!conversation) {
      const title = message.length > 48 ? `${message.slice(0, 48)}...` : message;
      conversation = await repositories.conversations.create({
        id: uuidv4(),
        userId,
        title,
        documentIds: activeDocIds,
        messages: [userMsg, assistantMsg],
        createdAt: now,
        updatedAt: now,
      });
    } else {
      conversation =
        (await repositories.conversations.update(conversation.id, userId, {
          documentIds: activeDocIds,
          messages: [...conversation.messages, userMsg, assistantMsg],
        })) ?? conversation;
    }

    await repositories.activities.create({
      id: uuidv4(),
      userId,
      type: 'chat_message',
      title: `Asked AI: "${message.slice(0, 60)}"`,
      metadata: { conversationId: conversation.id },
      createdAt: new Date().toISOString(),
    });

    res.status(200).json({
      success: true,
      data: {
        conversation,
        reply: assistantMsg,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function summarizeDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const {
      documentId,
      mode = 'detailed',
      format,
      detailLevel,
      enhancementMode,
      includeSections,
      outputLanguage,
    } = req.body as {
      documentId: string;
      mode?: SummaryMode;
      format?:
        | 'detailed_notes'
        | 'paragraphs'
        | 'bullets'
        | 'definitions_only'
        | 'qa'
        | 'exam_prep'
        | 'quick_revision'
        | 'custom';
      detailLevel?: 'short' | 'medium' | 'detailed' | 'very_detailed';
      enhancementMode?: 'source_only' | 'ai_enhanced';
      includeSections?: string[];
      outputLanguage?: string;
    };
    const doc = await repositories.documents.findById(documentId, userId);
    if (!doc) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    const processed = await getProcessedDocumentText(documentId);
    if (!processed?.fullText) {
      throw new AppError('Document text is not available yet', 400, 'DOCUMENT_NOT_READY');
    }

    const settings = await repositories.settings.getByUser(userId);
    const result = await geminiService.summarizeDocument({
      userId,
      title: doc.title,
      text: processed.fullText,
      pages: processed.pages,
      mode,
      format,
      detailLevel,
      enhancementMode,
      includeSections,
      outputLanguage: outputLanguage || settings.summaryOutputLanguage,
    });

    const formattedSummary = `${result.summary}\n\n**Key Takeaways:**\n${result.keyTakeaways
      .map((t) => `- ${t}`)
      .join('\n')}`;

    const updatedSummaries = {
      ...(doc.summaries ?? {}),
      [mode]: {
        mode,
        content: result.summary,
        keyTakeaways: result.keyTakeaways,
        coverageReport: result.coverageReport,
        updatedAt: new Date().toISOString(),
      },
    };

    const mergedTopics = Array.from(
      new Set([...(doc.extractedTopics ?? []), ...(result.topics ?? [])])
    );

    await repositories.documents.update(documentId, userId, {
      summary: formattedSummary,
      summaries: updatedSummaries,
      ...(mergedTopics.length > 0 ? { extractedTopics: mergedTopics } : {}),
    });

    res.status(200).json({
      success: true,
      data: {
        mode,
        summary: result.summary,
        keyTakeaways: result.keyTakeaways,
        topics: mergedTopics,
        coverageReport: result.coverageReport,
        savedSummary: updatedSummaries[mode],
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function explainConcept(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { concept, documentIds, level } = req.body as {
      concept: string;
      documentIds?: string[];
      level?: 'beginner' | 'intermediate' | 'advanced';
    };

    const chunks = await retrieveRelevantChunks({
      userId,
      query: concept,
      documentIds,
      topK: 4,
      minScore: 0.1,
    });
    const context = chunks.map((c) => `[${c.documentTitle}] ${c.content}`).join('\n\n');

    const result = await geminiService.explainConcept({
      userId,
      concept,
      context,
      level,
    });

    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function gatherSourceText(
  userId: string,
  documentIds: string[],
  noteIds: string[]
): Promise<{ combinedText: string; defaultTopic: string }> {
  const parts: string[] = [];
  const titles: string[] = [];

  for (const docId of documentIds) {
    const doc = await repositories.documents.findById(docId, userId);
    if (!doc) continue;
    titles.push(doc.title);
    const processed = await getProcessedDocumentText(docId);
    if (processed?.fullText) {
      parts.push(`Document "${doc.title}":\n${processed.fullText}`);
    }
  }

  for (const noteId of noteIds) {
    const note = await repositories.notes.findById(noteId, userId);
    if (!note) continue;
    titles.push(note.title);
    parts.push(`Note "${note.title}":\n${note.content}`);
  }

  if (parts.length === 0) {
    throw new AppError(
      'Please select at least one processed document or note with content',
      400,
      'NO_SOURCE_CONTENT'
    );
  }

  return {
    combinedText: parts.join('\n\n---\n\n'),
    defaultTopic: titles[0] || 'General Knowledge',
  };
}

export async function generateQuiz(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { title, topic, difficulty, questionCount, documentIds, noteIds } = req.body as {
      title?: string;
      topic?: string;
      difficulty: 'easy' | 'medium' | 'hard';
      questionCount: number;
      documentIds: string[];
      noteIds: string[];
    };

    const [source, existingQuizzes] = await Promise.all([
      gatherSourceText(userId, documentIds, noteIds),
      repositories.quizzes.findQuizzesByUser(userId),
    ]);
    const resolvedTopic = topic?.trim() || source.defaultTopic;

    const matchingQuizzes = existingQuizzes.filter((q) => {
      const docOverlap = q.sourceDocumentIds.some((id) => documentIds.includes(id));
      const noteOverlap = q.sourceNoteIds.some((id) => noteIds.includes(id));
      const topicMatch = q.topic.toLowerCase() === resolvedTopic.toLowerCase();
      return docOverlap || noteOverlap || topicMatch;
    });
    const excludeQuestions = matchingQuizzes
      .flatMap((q) => q.questions.map((item) => item.question))
      .slice(-200);
    const coveredTopics = Array.from(
      new Set(matchingQuizzes.flatMap((q) => q.questions.map((item) => item.topic).filter(Boolean)))
    );

    const generated = await geminiService.generateQuiz({
      userId,
      topic: resolvedTopic,
      difficulty,
      questionCount,
      sourceText: source.combinedText,
      excludeQuestions,
      coveredTopics,
      sectionOffset: matchingQuizzes.length,
    });

    const questions: QuizQuestion[] = generated.map((q) => ({
      id: uuidv4(),
      type: q.type,
      topic: q.topic || resolvedTopic,
      question: q.question,
      options: q.options,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    }));

    const quiz = await repositories.quizzes.createQuiz({
      id: uuidv4(),
      userId,
      title: title?.trim() || `${resolvedTopic} (${difficulty})`,
      topic: resolvedTopic,
      difficulty,
      sourceDocumentIds: documentIds,
      sourceNoteIds: noteIds,
      questions,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ success: true, data: { quiz } });
  } catch (err) {
    next(err);
  }
}

export async function generateFlashcards(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { topic, count, difficulty, coverageMode, documentIds, noteIds } = req.body as {
      topic?: string;
      count: number;
      difficulty?: 'easy' | 'medium' | 'hard';
      coverageMode?: 'key_concepts' | 'comprehensive';
      documentIds: string[];
      noteIds: string[];
    };

    const [source, existingCards] = await Promise.all([
      gatherSourceText(userId, documentIds, noteIds),
      repositories.flashcards.findByUser(userId),
    ]);
    const resolvedTopic = topic?.trim() || source.defaultTopic;

    const matchingCards = existingCards.filter((c) => {
      const docMatch = Boolean(c.documentId && documentIds.includes(c.documentId));
      const noteMatch = Boolean(c.noteId && noteIds.includes(c.noteId));
      const topicMatch = c.topic.toLowerCase() === resolvedTopic.toLowerCase();
      return docMatch || noteMatch || topicMatch;
    });
    const otherCards = existingCards.filter((c) => !matchingCards.includes(c));
    const excludeFronts = [
      ...matchingCards.map((c) => c.front),
      ...otherCards.map((c) => c.front),
    ].slice(0, 120);

    const generated = await geminiService.generateFlashcards({
      userId,
      topic: resolvedTopic,
      count,
      difficulty: difficulty ?? 'medium',
      coverageMode: coverageMode ?? 'comprehensive',
      sourceText: source.combinedText,
      excludeFronts,
    });

    const now = new Date().toISOString();
    const cards: Flashcard[] = generated.map((item) => ({
      id: uuidv4(),
      userId,
      front: item.front,
      back: item.back,
      topic: item.topic || resolvedTopic,
      documentId: documentIds[0],
      noteId: noteIds[0],
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      nextReviewAt: now,
      reviewCount: 0,
      createdAt: now,
      updatedAt: now,
    }));

    const saved = await repositories.flashcards.createMany(cards);
    res.status(201).json({ success: true, data: { flashcards: saved } });
  } catch (err) {
    next(err);
  }
}

export async function compareDocuments(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { documentIdA, documentIdB, focusQuestion } = req.body as {
      documentIdA: string;
      documentIdB: string;
      focusQuestion?: string;
    };

    const [docA, docB, textA, textB] = await Promise.all([
      repositories.documents.findById(documentIdA, userId),
      repositories.documents.findById(documentIdB, userId),
      getProcessedDocumentText(documentIdA),
      getProcessedDocumentText(documentIdB),
    ]);

    if (!docA || !docB) {
      throw new AppError('One or both documents were not found', 404, 'DOCUMENT_NOT_FOUND');
    }
    if (!textA?.fullText || !textB?.fullText) {
      throw new AppError('Both documents must be processed before comparison', 400, 'DOCUMENT_NOT_READY');
    }

    const result = await geminiService.compareDocuments({
      userId,
      docA: { title: docA.title, text: textA.fullText },
      docB: { title: docB.title, text: textB.fullText },
      focusQuestion,
    });

    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function extractConceptsEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { documentId } = req.body as { documentId: string };
    const result = await extractAndSaveDocumentConcepts(userId, documentId);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function extractAllConceptsEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const docs = (await repositories.documents.findByUser(userId)).filter(
      (d) => d.status === 'Completed'
    );
    if (docs.length === 0) {
      throw new AppError(
        'No processed documents found. Upload and process at least one document first.',
        400,
        'NO_DOCUMENTS'
      );
    }

    let totalNodes = 0;
    let totalEdges = 0;
    const processedDocs: string[] = [];

    for (const doc of docs) {
      const result = await extractAndSaveDocumentConcepts(userId, doc.id);
      totalNodes += result.nodesAdded;
      totalEdges += result.edgesAdded;
      processedDocs.push(doc.title);
    }

    res.status(200).json({
      success: true,
      data: {
        documentsProcessed: processedDocs.length,
        nodesAdded: totalNodes,
        edgesAdded: totalEdges,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function exportPdfEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { title, subtitle, content } = req.body as {
      title: string;
      subtitle?: string;
      content: string;
    };

    const pdfBuffer = await generateStudyPdfBuffer({
      title,
      subtitle,
      markdownContent: content,
    });

    const safeFileName = `${title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 60)}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.status(200).send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

export async function generateLastMinuteNotesEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { topic, query, documentIds, noteIds } = req.body as {
      topic?: string;
      query?: string;
      documentIds: string[];
      noteIds: string[];
    };

    let sourceText = '';
    let defaultTopic = topic?.trim() || query?.trim() || '';

    if (documentIds.length > 0 || noteIds.length > 0) {
      const source = await gatherSourceText(userId, documentIds, noteIds);
      sourceText = source.combinedText;
      if (!defaultTopic) defaultTopic = source.defaultTopic;
    }

    if (!sourceText && !topic?.trim() && !query?.trim()) {
      throw new AppError(
        'Please select a document/note or enter a topic or question to generate Last-Minute Notes.',
        400,
        'NO_SOURCE_CONTENT'
      );
    }

    const generated = await geminiService.generateLastMinuteNotes({
      userId,
      topic: defaultTopic || 'Quick Revision Notes',
      query: query?.trim(),
      sourceText: sourceText || undefined,
    });

    const now = new Date().toISOString();
    const savedNote = await repositories.notes.create({
      id: uuidv4(),
      userId,
      title: generated.title || `${defaultTopic} — Last-Minute Notes`,
      content: generated.contentMarkdown,
      tags: ['last-minute-notes'],
      isPinned: false,
      linkedDocumentIds: documentIds,
      createdAt: now,
      updatedAt: now,
    });

    await repositories.activities.create({
      id: uuidv4(),
      userId,
      type: 'note_created',
      title: `Generated Last-Minute Notes: "${savedNote.title}"`,
      metadata: { noteId: savedNote.id, source: 'last-minute-notes' },
      createdAt: now,
    });

    res.status(201).json({ success: true, data: { note: savedNote } });
  } catch (err) {
    next(err);
  }
}

export async function generateRevisionPlanEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { goal, topic, days, documentIds, noteIds } = req.body as {
      goal: string;
      topic?: string;
      days: number;
      documentIds: string[];
      noteIds: string[];
    };

    let sourceText: string | undefined;
    let resolvedTopic = topic?.trim() || goal;

    if (documentIds.length > 0 || noteIds.length > 0) {
      const source = await gatherSourceText(userId, documentIds, noteIds);
      sourceText = source.combinedText;
      if (!topic?.trim()) resolvedTopic = source.defaultTopic;
    }

    const plan = await geminiService.generateRevisionPlan({
      userId,
      goal,
      topic: resolvedTopic,
      days,
      sourceText,
    });

    const now = Date.now();
    const createdTasks = [];
    for (const item of plan.tasks) {
      const due = new Date(now + Math.max(0, Math.min(days - 1, item.dayOffset)) * 86_400_000);
      const iso = new Date().toISOString();
      const task = await repositories.revisions.create({
        id: uuidv4(),
        userId,
        title: item.title,
        topic: item.topic || resolvedTopic,
        description: item.description,
        documentId: documentIds[0],
        dueDate: due.toISOString(),
        status: 'pending',
        priority: item.priority,
        difficulty: item.difficulty,
        source: 'ai',
        intervalDays: 1,
        repetitions: 0,
        easeFactor: 2.5,
        createdAt: iso,
        updatedAt: iso,
      });
      createdTasks.push(task);
    }

    res.status(201).json({
      success: true,
      data: {
        planTitle: plan.planTitle,
        tasks: createdTasks,
      },
    });
  } catch (err) {
    next(err);
  }
}
