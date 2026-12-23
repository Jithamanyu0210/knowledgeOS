import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { repositories } from '../repositories/index.js';

export async function getSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const settings = await repositories.settings.getByUser(req.user!.id);
    res.status(200).json({ success: true, data: { settings } });
  } catch (err) {
    next(err);
  }
}

export async function updateSettings(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const current = await repositories.settings.getByUser(req.user!.id);
    const updated = await repositories.settings.upsert({
      ...current,
      ...req.body,
      userId: req.user!.id,
      updatedAt: new Date().toISOString(),
    });
    res.status(200).json({ success: true, data: { settings: updated } });
  } catch (err) {
    next(err);
  }
}

export async function getUsage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const records = await repositories.usage.findByUser(req.user!.id);
    const totals = records.reduce(
      (acc, r) => {
        acc.requests += 1;
        acc.promptTokens += r.promptTokens;
        acc.candidatesTokens += r.candidatesTokens;
        acc.totalTokens += r.totalTokens;
        return acc;
      },
      { requests: 0, promptTokens: 0, candidatesTokens: 0, totalTokens: 0 }
    );

    res.status(200).json({
      success: true,
      data: {
        aiConfigured: env.isGeminiConfigured,
        model: env.GEMINI_MODEL,
        totals,
        recent: records.slice(0, 20),
      },
    });
  } catch (err) {
    next(err);
  }
}
