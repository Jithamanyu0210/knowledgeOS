import { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { repositories } from '../repositories/index.js';
import { calculateNextReview } from '../services/revision/scheduler.service.js';
import { AppError } from '../utils/errors.js';
import { getParam } from '../utils/params.js';

export async function listFlashcards(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const [flashcards, reviews] = await Promise.all([
      repositories.flashcards.findByUser(userId),
      repositories.flashcards.findReviewsByUser(userId),
    ]);
    res.status(200).json({ success: true, data: { flashcards, reviews } });
  } catch (err) {
    next(err);
  }
}

export async function createFlashcard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const now = new Date().toISOString();
    const card = await repositories.flashcards.create({
      id: uuidv4(),
      userId,
      front: req.body.front,
      back: req.body.back,
      topic: req.body.topic,
      documentId: req.body.documentId,
      noteId: req.body.noteId,
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      nextReviewAt: now,
      reviewCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    res.status(201).json({ success: true, data: { flashcard: card } });
  } catch (err) {
    next(err);
  }
}

export async function updateFlashcard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const patch: Record<string, unknown> = {};
    if (req.body.front !== undefined) patch.front = req.body.front;
    if (req.body.back !== undefined) patch.back = req.body.back;
    if (req.body.topic !== undefined) patch.topic = req.body.topic;

    const updated = await repositories.flashcards.update(getParam(req), userId, patch);
    if (!updated) {
      throw new AppError('Flashcard not found', 404, 'FLASHCARD_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { flashcard: updated } });
  } catch (err) {
    next(err);
  }
}

export async function deleteFlashcard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const deleted = await repositories.flashcards.delete(getParam(req), req.user!.id);
    if (!deleted) {
      throw new AppError('Flashcard not found', 404, 'FLASHCARD_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { message: 'Flashcard deleted' } });
  } catch (err) {
    next(err);
  }
}

export async function reviewFlashcard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { rating } = req.body as { rating: 'easy' | 'difficult' };
    const card = await repositories.flashcards.findById(getParam(req), userId);
    if (!card) {
      throw new AppError('Flashcard not found', 404, 'FLASHCARD_NOT_FOUND');
    }

    const quality = rating === 'easy' ? 5 : 2;
    const sm2 = calculateNextReview(
      {
        intervalDays: card.intervalDays,
        repetitions: card.repetitions,
        easeFactor: card.easeFactor,
      },
      quality
    );

    const now = new Date().toISOString();
    const updated = await repositories.flashcards.update(card.id, userId, {
      intervalDays: sm2.intervalDays,
      repetitions: sm2.repetitions,
      easeFactor: sm2.easeFactor,
      nextReviewAt: sm2.nextReviewAt,
      lastDifficulty: rating,
      reviewCount: card.reviewCount + 1,
    });

    const review = await repositories.flashcards.addReview({
      id: uuidv4(),
      flashcardId: card.id,
      userId,
      rating,
      reviewedAt: now,
    });

    await repositories.activities.create({
      id: uuidv4(),
      userId,
      type: 'flashcard_reviewed',
      title: `Reviewed flashcard (${rating}) in "${card.topic}"`,
      metadata: { flashcardId: card.id, rating },
      createdAt: now,
    });

    res.status(200).json({ success: true, data: { flashcard: updated, review } });
  } catch (err) {
    next(err);
  }
}
