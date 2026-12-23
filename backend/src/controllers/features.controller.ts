import { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { repositories } from '../repositories/index.js';
import {
  focusSessionsStore,
  highlightColorSchema,
  highlightsStore,
  roadmapsStore,
  RoadmapTask,
} from '../repositories/local/featureStores.js';
import { geminiService } from '../services/ai/gemini.service.js';
import { AppError } from '../utils/errors.js';
import { getParam } from '../utils/params.js';

const createHighlightSchema = z.object({
  documentId: z.string().uuid(),
  pageNumber: z.number().int().positive().optional(),
  selectedText: z.string().trim().min(1, 'Selected text is required').max(4000),
  color: highlightColorSchema.default('yellow'),
  annotation: z.string().trim().max(2000).default(''),
});

const updateHighlightSchema = z.object({
  color: highlightColorSchema.optional(),
  annotation: z.string().trim().max(2000).optional(),
});

const generateRoadmapSchema = z.object({
  goal: z.string().trim().min(3).max(400),
  subject: z.string().trim().min(1).max(120),
  currentLevel: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  targetLevel: z.enum(['intermediate', 'advanced', 'expert']).default('advanced'),
  days: z.coerce.number().int().min(1).max(90).default(14),
  dailyHours: z.coerce.number().min(0.5).max(12).default(1.5),
  targetDate: z.string().optional(),
  language: z.string().trim().min(1).max(40).default('English'),
});

const createFocusSessionSchema = z.object({
  topic: z.string().trim().min(1).max(160),
  documentId: z.string().uuid().optional(),
  noteId: z.string().uuid().optional(),
  mode: z.enum(['pomodoro', 'custom']).default('pomodoro'),
  plannedMinutes: z.coerce.number().int().min(1).max(360),
  focusedSeconds: z.coerce.number().int().min(1).max(86400),
  summary: z.string().trim().max(2000).default(''),
});

// ─── 1. Learning Journey Timeline ──────────────────────────────────────────
export async function getTimeline(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const range = String(req.query.range || 'all');
    const typeFilter = String(req.query.type || '');

    const allActivities = await repositories.activities.findByUser(userId, 500);
    const now = Date.now();
    const cutoff =
      range === 'daily'
        ? now - 86_400_000
        : range === 'weekly'
        ? now - 7 * 86_400_000
        : range === 'monthly'
        ? now - 30 * 86_400_000
        : 0;

    const events = allActivities.filter((evt) => {
      if (cutoff > 0 && new Date(evt.createdAt).getTime() < cutoff) return false;
      if (typeFilter && evt.type !== typeFilter) return false;
      return true;
    });

    res.status(200).json({ success: true, data: { events } });
  } catch (err) {
    next(err);
  }
}

// ─── 2. Smart Highlights & Annotations ─────────────────────────────────────
export async function listHighlights(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const documentId = req.query.documentId ? String(req.query.documentId) : '';
    const color = req.query.color ? String(req.query.color) : '';
    const search = req.query.search ? String(req.query.search).toLowerCase() : '';

    const all = await highlightsStore.readAll();
    const filtered = all
      .filter((h) => h.userId === userId)
      .filter((h) => (!documentId ? true : h.documentId === documentId))
      .filter((h) => (!color ? true : h.color === color))
      .filter((h) =>
        !search
          ? true
          : h.selectedText.toLowerCase().includes(search) ||
            h.annotation.toLowerCase().includes(search) ||
            h.documentTitle.toLowerCase().includes(search)
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.status(200).json({ success: true, data: { highlights: filtered } });
  } catch (err) {
    next(err);
  }
}

export async function createHighlight(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const parsed = createHighlightSchema.parse(req.body);
    const doc = await repositories.documents.findById(parsed.documentId, userId);
    if (!doc) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    const now = new Date().toISOString();
    const record = {
      id: uuidv4(),
      userId,
      documentId: doc.id,
      documentTitle: doc.title,
      pageNumber: parsed.pageNumber,
      selectedText: parsed.selectedText,
      color: parsed.color,
      annotation: parsed.annotation,
      createdAt: now,
      updatedAt: now,
    };

    const created = await highlightsStore.mutate((items) => ({
      items: [record, ...items],
      result: record,
    }));

    await repositories.activities.create({
      id: uuidv4(),
      userId,
      type: 'note_created',
      title: `Highlighted passage in "${doc.title}"`,
      metadata: { documentId: doc.id, highlightId: created.id },
      createdAt: now,
    });

    res.status(201).json({ success: true, data: { highlight: created } });
  } catch (err) {
    next(err);
  }
}

export async function updateHighlight(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const patch = updateHighlightSchema.parse(req.body);
    const now = new Date().toISOString();

    const updated = await highlightsStore.mutate((items) => {
      const idx = items.findIndex((h) => h.id === id && h.userId === userId);
      if (idx === -1) return { items, result: null };
      const nextItem = { ...items[idx], ...patch, updatedAt: now };
      const copy = [...items];
      copy[idx] = nextItem;
      return { items: copy, result: nextItem };
    });

    if (!updated) throw new AppError('Highlight not found', 404, 'HIGHLIGHT_NOT_FOUND');
    res.status(200).json({ success: true, data: { highlight: updated } });
  } catch (err) {
    next(err);
  }
}

export async function deleteHighlight(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const deleted = await highlightsStore.mutate((items) => {
      const exists = items.some((h) => h.id === id && h.userId === userId);
      return {
        items: items.filter((h) => !(h.id === id && h.userId === userId)),
        result: exists,
      };
    });
    if (!deleted) throw new AppError('Highlight not found', 404, 'HIGHLIGHT_NOT_FOUND');
    res.status(200).json({ success: true, data: { message: 'Highlight deleted' } });
  } catch (err) {
    next(err);
  }
}

// ─── 3. AI Study Roadmap ───────────────────────────────────────────────────
export async function listRoadmaps(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const all = await roadmapsStore.readAll();
    const mine = all
      .filter((r) => r.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.status(200).json({ success: true, data: { roadmaps: mine } });
  } catch (err) {
    next(err);
  }
}

export async function generateRoadmap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const parsed = generateRoadmapSchema.parse(req.body);
    const docs = (await repositories.documents.findByUser(userId))
      .filter((d) => d.status === 'Completed')
      .map((d) => d.title);

    const generated = await geminiService.generateStudyRoadmap({
      userId,
      goal: parsed.goal,
      subject: parsed.subject,
      currentLevel: parsed.currentLevel,
      targetLevel: parsed.targetLevel,
      days: parsed.days,
      dailyHours: parsed.dailyHours,
      language: parsed.language,
      availableDocs: docs.slice(0, 12),
    });

    const nowMs = Date.now();
    const nowIso = new Date().toISOString();
    const targetDate =
      parsed.targetDate || new Date(nowMs + parsed.days * 86_400_000).toISOString().slice(0, 10);

    const tasks: RoadmapTask[] = generated.tasks.map((t) => ({
      id: uuidv4(),
      dayNumber: t.dayNumber,
      weekNumber: t.weekNumber,
      title: t.title,
      topic: t.topic,
      description: t.description,
      prerequisites: t.prerequisites,
      exercise: t.exercise,
      estimatedMinutes: t.estimatedMinutes,
      status: 'pending',
      dueDate: new Date(nowMs + (t.dayNumber - 1) * 86_400_000).toISOString(),
    }));

    const roadmap = {
      id: uuidv4(),
      userId,
      title: generated.title,
      goal: parsed.goal,
      subject: parsed.subject,
      currentLevel: parsed.currentLevel,
      targetLevel: parsed.targetLevel,
      days: parsed.days,
      dailyHours: parsed.dailyHours,
      targetDate,
      language: parsed.language,
      source: 'ai' as const,
      status: 'active' as const,
      tasks,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const saved = await roadmapsStore.mutate((items) => ({
      items: [roadmap, ...items],
      result: roadmap,
    }));

    await repositories.activities.create({
      id: uuidv4(),
      userId,
      type: 'note_created',
      title: `Created AI Study Roadmap: "${saved.title}" (${saved.tasks.length} tasks)`,
      metadata: { roadmapId: saved.id },
      createdAt: nowIso,
    });

    res.status(201).json({ success: true, data: { roadmap: saved } });
  } catch (err) {
    next(err);
  }
}

const manualRoadmapSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(500).default(''),
  subject: z.string().trim().min(1).max(120),
  targetDate: z.string().optional(),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        topic: z.string().trim().max(120).optional(),
        description: z.string().trim().max(500).optional(),
        dayNumber: z.coerce.number().int().min(1).max(365).optional(),
        estimatedMinutes: z.coerce.number().int().min(5).max(480).optional(),
      })
    )
    .default([]),
});

export async function createManualRoadmap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const parsed = manualRoadmapSchema.parse(req.body);
    const nowMs = Date.now();
    const nowIso = new Date().toISOString();
    const targetDate =
      parsed.targetDate || new Date(nowMs + 14 * 86_400_000).toISOString().slice(0, 10);

    const tasks: RoadmapTask[] = parsed.tasks.map((t, idx) => {
      const day = t.dayNumber ?? idx + 1;
      return {
        id: uuidv4(),
        dayNumber: day,
        weekNumber: Math.max(1, Math.ceil(day / 7)),
        title: t.title,
        topic: t.topic?.trim() || parsed.subject,
        description: t.description?.trim() || '',
        prerequisites: [],
        exercise: '',
        estimatedMinutes: t.estimatedMinutes ?? 30,
        status: 'pending',
        dueDate: new Date(nowMs + (day - 1) * 86_400_000).toISOString(),
      };
    });

    const days = Math.max(1, tasks.reduce((max, t) => Math.max(max, t.dayNumber), 1));
    const roadmap = {
      id: uuidv4(),
      userId,
      title: parsed.title,
      goal: parsed.description || parsed.title,
      subject: parsed.subject,
      currentLevel: 'custom',
      targetLevel: 'custom',
      days,
      dailyHours: 1,
      targetDate,
      language: 'English',
      source: 'manual' as const,
      status: 'active' as const,
      tasks,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const saved = await roadmapsStore.mutate((items) => ({
      items: [roadmap, ...items],
      result: roadmap,
    }));

    await repositories.activities.create({
      id: uuidv4(),
      userId,
      type: 'note_created',
      title: `Created manual study roadmap: "${saved.title}"`,
      metadata: { roadmapId: saved.id, source: 'manual' },
      createdAt: nowIso,
    });

    res.status(201).json({ success: true, data: { roadmap: saved } });
  } catch (err) {
    next(err);
  }
}

export async function updateRoadmap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const { status, taskId, taskStatus, addTask, deleteTaskId } = req.body as {
      status?: 'active' | 'paused' | 'completed';
      taskId?: string;
      taskStatus?: 'pending' | 'completed' | 'skipped';
      addTask?: {
        title: string;
        topic?: string;
        description?: string;
        dayNumber?: number;
        estimatedMinutes?: number;
      };
      deleteTaskId?: string;
    };
    const now = new Date().toISOString();

    const updated = await roadmapsStore.mutate((items) => {
      const idx = items.findIndex((r) => r.id === id && r.userId === userId);
      if (idx === -1) return { items, result: null };
      const current = items[idx];

      let nextTasks = [...current.tasks];
      if (taskId && taskStatus) {
        nextTasks = nextTasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: taskStatus,
                completedAt: taskStatus === 'completed' ? now : undefined,
              }
            : t
        );
      }
      if (addTask?.title?.trim()) {
        const day = addTask.dayNumber ?? nextTasks.length + 1;
        nextTasks.push({
          id: uuidv4(),
          dayNumber: day,
          weekNumber: Math.max(1, Math.ceil(day / 7)),
          title: addTask.title.trim(),
          topic: addTask.topic?.trim() || current.subject,
          description: addTask.description?.trim() || '',
          prerequisites: [],
          exercise: '',
          estimatedMinutes: addTask.estimatedMinutes ?? 30,
          status: 'pending',
          dueDate: new Date(Date.now() + (day - 1) * 86_400_000).toISOString(),
        });
      }
      if (deleteTaskId) {
        nextTasks = nextTasks.filter((t) => t.id !== deleteTaskId);
      }

      const allDone =
        nextTasks.length > 0 && nextTasks.every((t) => t.status === 'completed' || t.status === 'skipped');

      const nextRoadmap = {
        ...current,
        status: status ?? (allDone ? ('completed' as const) : current.status),
        tasks: nextTasks,
        updatedAt: now,
      };
      const copy = [...items];
      copy[idx] = nextRoadmap;
      return { items: copy, result: nextRoadmap };
    });

    if (!updated) throw new AppError('Roadmap not found', 404, 'ROADMAP_NOT_FOUND');
    res.status(200).json({ success: true, data: { roadmap: updated } });
  } catch (err) {
    next(err);
  }
}

export async function deleteRoadmap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const deleted = await roadmapsStore.mutate((items) => {
      const exists = items.some((r) => r.id === id && r.userId === userId);
      return {
        items: items.filter((r) => !(r.id === id && r.userId === userId)),
        result: exists,
      };
    });
    if (!deleted) throw new AppError('Roadmap not found', 404, 'ROADMAP_NOT_FOUND');
    res.status(200).json({ success: true, data: { message: 'Roadmap deleted' } });
  } catch (err) {
    next(err);
  }
}

// ─── 4. Focus & Study Mode ─────────────────────────────────────────────────
export async function listFocusSessions(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const all = await focusSessionsStore.readAll();
    const sessions = all
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());

    const totalFocusedSeconds = sessions.reduce((acc, s) => acc + s.focusedSeconds, 0);
    const avgMinutes =
      sessions.length > 0 ? Math.round(totalFocusedSeconds / 60 / sessions.length) : 0;

    const todayStr = new Date().toISOString().slice(0, 10);
    const weekAgo = Date.now() - 7 * 86_400_000;
    const todayMinutes = Math.round(
      sessions
        .filter((s) => s.completedAt.startsWith(todayStr))
        .reduce((acc, s) => acc + s.focusedSeconds, 0) / 60
    );
    const weeklyMinutes = Math.round(
      sessions
        .filter((s) => new Date(s.completedAt).getTime() >= weekAgo)
        .reduce((acc, s) => acc + s.focusedSeconds, 0) / 60
    );

    const topicSeconds = new Map<string, number>();
    for (const s of sessions) {
      topicSeconds.set(s.topic, (topicSeconds.get(s.topic) ?? 0) + s.focusedSeconds);
    }
    const topTopics = Array.from(topicSeconds.entries())
      .map(([topic, seconds]) => ({ topic, minutes: Math.round(seconds / 60) }))
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 6);

    res.status(200).json({
      success: true,
      data: {
        sessions,
        stats: {
          totalFocusedMinutes: Math.round(totalFocusedSeconds / 60),
          completedSessions: sessions.length,
          averageSessionMinutes: avgMinutes,
          todayMinutes,
          weeklyMinutes,
          topTopics,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createFocusSession(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const parsed = createFocusSessionSchema.parse(req.body);
    const now = new Date().toISOString();

    const record = {
      id: uuidv4(),
      userId,
      topic: parsed.topic,
      documentId: parsed.documentId,
      noteId: parsed.noteId,
      mode: parsed.mode,
      plannedMinutes: parsed.plannedMinutes,
      focusedSeconds: parsed.focusedSeconds,
      summary: parsed.summary,
      completedAt: now,
      createdAt: now,
    };

    const saved = await focusSessionsStore.mutate((items) => ({
      items: [record, ...items],
      result: record,
    }));

    const mins = Math.max(1, Math.round(parsed.focusedSeconds / 60));
    await repositories.activities.create({
      id: uuidv4(),
      userId,
      type: 'revision_completed',
      title: `Completed ${mins}m focus session on "${parsed.topic}"`,
      metadata: { focusSessionId: saved.id, focusedSeconds: parsed.focusedSeconds },
      createdAt: now,
    });

    res.status(201).json({ success: true, data: { session: saved } });
  } catch (err) {
    next(err);
  }
}

// ─── 5. Knowledge Mastery Map ──────────────────────────────────────────────
export async function getMasteryMap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const [docs, nodes, attempts, flashcards, revisions] = await Promise.all([
      repositories.documents.findByUser(userId),
      repositories.graph.getNodes(userId),
      repositories.quizzes.findAttemptsByUser(userId),
      repositories.flashcards.findByUser(userId),
      repositories.revisions.findByUser(userId),
    ]);

    const topicMap = new Map<
      string,
      {
        topic: string;
        correct: number;
        total: number;
        attemptCount: number;
        easyCards: number;
        difficultCards: number;
        completedRevisions: number;
        lastAssessedAt: string | null;
        relatedDocIds: Set<string>;
      }
    >();

    const ensureTopic = (rawName: string) => {
      const clean = rawName.trim();
      const key = clean.toLowerCase();
      if (!topicMap.has(key)) {
        topicMap.set(key, {
          topic: clean,
          correct: 0,
          total: 0,
          attemptCount: 0,
          easyCards: 0,
          difficultCards: 0,
          completedRevisions: 0,
          lastAssessedAt: null,
          relatedDocIds: new Set(),
        });
      }
      return topicMap.get(key)!;
    };

    const touchDate = (entry: { lastAssessedAt: string | null }, iso?: string) => {
      if (!iso) return;
      if (!entry.lastAssessedAt || new Date(iso) > new Date(entry.lastAssessedAt)) {
        entry.lastAssessedAt = iso;
      }
    };

    // Include concepts from Knowledge Graph (NOT auto-scored high just for existing!)
    for (const node of nodes) {
      const e = ensureTopic(node.label);
      node.documentIds.forEach((id) => e.relatedDocIds.add(id));
    }

    for (const attempt of attempts) {
      for (const [topicName, b] of Object.entries(attempt.topicBreakdown)) {
        const e = ensureTopic(topicName);
        e.correct += b.correct;
        e.total += b.total;
        e.attemptCount += 1;
        touchDate(e, attempt.completedAt);
      }
    }

    for (const card of flashcards) {
      const e = ensureTopic(card.topic);
      if (card.documentId) e.relatedDocIds.add(card.documentId);
      if (card.lastDifficulty === 'easy') e.easyCards += 1;
      if (card.lastDifficulty === 'difficult') e.difficultCards += 1;
      if (card.reviewCount > 0) touchDate(e, card.updatedAt);
    }

    for (const rev of revisions) {
      const e = ensureTopic(rev.topic);
      if (rev.documentId) e.relatedDocIds.add(rev.documentId);
      if (rev.status === 'completed') {
        e.completedRevisions += 1;
        touchDate(e, rev.completedAt);
      }
    }

    const docTitleMap = new Map(docs.map((d) => [d.id, d.title]));

    const topics = Array.from(topicMap.values()).map((e) => {
      const quizAcc = e.total > 0 ? (e.correct / e.total) * 100 : null;
      const cardTotal = e.easyCards + e.difficultCards;
      const cardAcc = cardTotal > 0 ? (e.easyCards / cardTotal) * 100 : null;
      const hasEvidence = quizAcc !== null || cardAcc !== null;

      let masteryScore: number | null = null;
      if (quizAcc !== null && cardAcc !== null) {
        masteryScore = Math.round(quizAcc * 0.7 + cardAcc * 0.3);
      } else if (quizAcc !== null) {
        masteryScore = Math.round(quizAcc);
      } else if (cardAcc !== null) {
        masteryScore = Math.round(cardAcc);
      }

      const status: 'strong' | 'developing' | 'needs_improvement' | 'not_assessed' =
        !hasEvidence || masteryScore === null
          ? 'not_assessed'
          : masteryScore >= 75
          ? 'strong'
          : masteryScore >= 50
          ? 'developing'
          : 'needs_improvement';

      const recommendedAction =
        status === 'not_assessed'
          ? 'Take your first quiz or review flashcards on this topic'
          : status === 'needs_improvement'
          ? 'Revise weak points and retake a quiz'
          : status === 'developing'
          ? 'Practice more flashcards to solidify recall'
          : 'Keep sharp with periodic SM-2 revision';

      return {
        topic: e.topic,
        masteryScore,
        status,
        lastAssessedAt: e.lastAssessedAt,
        assessmentCount: e.attemptCount + cardTotal,
        quizAccuracy: quizAcc !== null ? Math.round(quizAcc) : null,
        difficultFlashcards: e.difficultCards,
        completedRevisions: e.completedRevisions,
        relatedDocuments: Array.from(e.relatedDocIds)
          .map((id) => ({ id, title: docTitleMap.get(id) || 'Document' }))
          .slice(0, 5),
        recommendedAction,
      };
    });

    topics.sort((a, b) => (b.masteryScore ?? -1) - (a.masteryScore ?? -1));

    res.status(200).json({ success: true, data: { topics } });
  } catch (err) {
    next(err);
  }
}
