import { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { repositories } from '../repositories/index.js';
import { calculateNextReview } from '../services/revision/scheduler.service.js';
import { AppError } from '../utils/errors.js';
import { getParam } from '../utils/params.js';

export async function listRevisions(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const tasks = await repositories.revisions.findByUser(userId);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 24 * 60 * 60 * 1000 - 1;

    const overdue = tasks.filter(
      (t) => t.status === 'pending' && new Date(t.dueDate).getTime() < startOfToday
    );
    const today = tasks.filter((t) => {
      const due = new Date(t.dueDate).getTime();
      return t.status === 'pending' && due >= startOfToday && due <= endOfToday;
    });
    const upcoming = tasks.filter(
      (t) => t.status === 'pending' && new Date(t.dueDate).getTime() > endOfToday
    );
    const completed = tasks.filter((t) => t.status === 'completed');

    res.status(200).json({
      success: true,
      data: {
        tasks,
        buckets: { overdue, today, upcoming, completed },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createRevision(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const now = new Date().toISOString();
    const task = await repositories.revisions.create({
      id: uuidv4(),
      userId,
      title: req.body.title,
      topic: req.body.topic,
      description: req.body.description ?? '',
      documentId: req.body.documentId,
      dueDate: new Date(req.body.dueDate).toISOString(),
      status: 'pending',
      priority: req.body.priority ?? 'medium',
      difficulty: req.body.difficulty,
      source: 'manual',
      intervalDays: 1,
      repetitions: 0,
      easeFactor: 2.5,
      createdAt: now,
      updatedAt: now,
    });
    res.status(201).json({ success: true, data: { task } });
  } catch (err) {
    next(err);
  }
}

export async function updateRevision(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const existing = await repositories.revisions.findById(getParam(req), userId);
    if (!existing) {
      throw new AppError('Revision task not found', 404, 'REVISION_NOT_FOUND');
    }

    const patch: Record<string, unknown> = { ...req.body };
    delete patch.quality;

    const now = new Date().toISOString();

    if (req.body.status === 'completed' && existing.status !== 'completed') {
      const quality = typeof req.body.quality === 'number' ? req.body.quality : 4;
      const nextSchedule = calculateNextReview(
        {
          intervalDays: existing.intervalDays,
          repetitions: existing.repetitions,
          easeFactor: existing.easeFactor,
        },
        quality
      );

      patch.completedAt = now;
      patch.intervalDays = nextSchedule.intervalDays;
      patch.repetitions = nextSchedule.repetitions;
      patch.easeFactor = nextSchedule.easeFactor;

      // Auto-create next spaced repetition follow-up task
      await repositories.revisions.create({
        id: uuidv4(),
        userId,
        title: existing.title,
        topic: existing.topic,
        description: existing.description,
        documentId: existing.documentId,
        dueDate: nextSchedule.nextReviewAt,
        status: 'pending',
        priority: quality < 3 ? 'high' : 'medium',
        difficulty: existing.difficulty,
        source: 'sm2',
        intervalDays: nextSchedule.intervalDays,
        repetitions: nextSchedule.repetitions,
        easeFactor: nextSchedule.easeFactor,
        createdAt: now,
        updatedAt: now,
      });

      await repositories.activities.create({
        id: uuidv4(),
        userId,
        type: 'revision_completed',
        title: `Completed revision "${existing.title}" (next in ${nextSchedule.intervalDays}d)`,
        metadata: { revisionId: existing.id, intervalDays: nextSchedule.intervalDays },
        createdAt: now,
      });
    }

    const updated = await repositories.revisions.update(existing.id, userId, patch);
    res.status(200).json({ success: true, data: { task: updated } });
  } catch (err) {
    next(err);
  }
}

export async function deleteRevision(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const deleted = await repositories.revisions.delete(getParam(req), req.user!.id);
    if (!deleted) {
      throw new AppError('Revision task not found', 404, 'REVISION_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { message: 'Revision task deleted' } });
  } catch (err) {
    next(err);
  }
}
