import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import aiRoutes from './routes/ai.routes.js';
import authRoutes from './routes/auth.routes.js';
import {
  analyticsRouter,
  graphRouter,
  searchRouter,
  settingsRouter,
  usageRouter,
} from './routes/core.routes.js';
import documentsRoutes from './routes/documents.routes.js';
import featuresRoutes from './routes/features.routes.js';
import flashcardsRoutes from './routes/flashcards.routes.js';
import notesRoutes from './routes/notes.routes.js';
import quizzesRoutes from './routes/quizzes.routes.js';
import revisionRoutes from './routes/revision.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' },
    },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'AUTH_RATE_LIMITED',
        message: 'Too many authentication attempts. Please try again shortly.',
      },
    },
  });

  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: 'KnowledgeOS API',
        environment: env.NODE_ENV,
        aiConfigured: env.isGeminiConfigured,
        storageMode: 'local-json-dev',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/search', searchRouter);
  app.use('/api/notes', notesRoutes);
  app.use('/api/graph', graphRouter);
  app.use('/api/quizzes', quizzesRoutes);
  app.use('/api/flashcards', flashcardsRoutes);
  app.use('/api/revision', revisionRoutes);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/features', featuresRoutes);
  app.use('/api/settings', settingsRouter);
  app.use('/api/usage', usageRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
