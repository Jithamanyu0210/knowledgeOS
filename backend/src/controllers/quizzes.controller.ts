import { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { repositories } from '../repositories/index.js';
import { QuizAnswerSubmission } from '../types/models.js';
import { AppError } from '../utils/errors.js';
import { getParam } from '../utils/params.js';

export async function listQuizzes(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const [quizzes, attempts] = await Promise.all([
      repositories.quizzes.findQuizzesByUser(userId),
      repositories.quizzes.findAttemptsByUser(userId),
    ]);

    res.status(200).json({ success: true, data: { quizzes, attempts } });
  } catch (err) {
    next(err);
  }
}

export async function deleteQuiz(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const deleted = await repositories.quizzes.deleteQuiz(getParam(req), req.user!.id);
    if (!deleted) {
      throw new AppError('Quiz not found', 404, 'QUIZ_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { message: 'Quiz deleted' } });
  } catch (err) {
    next(err);
  }
}

export async function submitQuizAttempt(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const quiz = await repositories.quizzes.findQuizById(getParam(req), userId);
    if (!quiz) {
      throw new AppError('Quiz not found', 404, 'QUIZ_NOT_FOUND');
    }

    const submitted = req.body.answers as Array<{
      questionId: string;
      selectedAnswer: string;
    }>;
    const answerMap = new Map(submitted.map((a) => [a.questionId, a.selectedAnswer]));

    let score = 0;
    const topicBreakdown: Record<string, { correct: number; total: number }> = {};
    const incorrectConceptsSet = new Set<string>();

    const evaluatedAnswers: QuizAnswerSubmission[] = quiz.questions.map((q) => {
      const selected = (answerMap.get(q.id) ?? '').trim();
      const isCorrect = selected.toLowerCase() === q.correctAnswer.trim().toLowerCase();
      if (isCorrect) score += 1;

      const subTopic = q.topic || quiz.topic;
      if (!topicBreakdown[subTopic]) {
        topicBreakdown[subTopic] = { correct: 0, total: 0 };
      }
      topicBreakdown[subTopic].total += 1;
      if (isCorrect) {
        topicBreakdown[subTopic].correct += 1;
      } else {
        incorrectConceptsSet.add(subTopic);
      }

      return {
        questionId: q.id,
        selectedAnswer: selected,
        isCorrect,
      };
    });

    const totalQuestions = quiz.questions.length;
    const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    const now = new Date().toISOString();

    const attempt = await repositories.quizzes.createAttempt({
      id: uuidv4(),
      quizId: quiz.id,
      userId,
      quizTitle: quiz.title,
      topic: quiz.topic,
      difficulty: quiz.difficulty,
      answers: evaluatedAnswers,
      score,
      totalQuestions,
      percentage,
      topicBreakdown,
      incorrectConcepts: Array.from(incorrectConceptsSet),
      completedAt: now,
    });

    await repositories.activities.create({
      id: uuidv4(),
      userId,
      type: 'quiz_completed',
      title: `Scored ${percentage}% on "${quiz.title}"`,
      metadata: { quizId: quiz.id, score, totalQuestions, percentage },
      createdAt: now,
    });

    // Schedule smart revision for weak topics (< 70%)
    if (percentage < 70 && incorrectConceptsSet.size > 0) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const weakTopic = Array.from(incorrectConceptsSet)[0];
      await repositories.revisions.create({
        id: uuidv4(),
        userId,
        title: `Revise weak concepts in ${quiz.topic}`,
        topic: weakTopic,
        description: `Quiz "${quiz.title}" scored ${percentage}%. Review: ${Array.from(
          incorrectConceptsSet
        ).join(', ')}.`,
        quizId: quiz.id,
        dueDate: tomorrow.toISOString(),
        status: 'pending',
        priority: percentage < 50 ? 'high' : 'medium',
        intervalDays: 1,
        repetitions: 0,
        easeFactor: 2.3,
        lastScore: percentage,
        createdAt: now,
        updatedAt: now,
      });
    }

    res.status(201).json({ success: true, data: { attempt } });
  } catch (err) {
    next(err);
  }
}
