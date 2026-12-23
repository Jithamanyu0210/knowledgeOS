import fs from 'node:fs/promises';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await Promise.all([
    fs.mkdir(env.dataDir, { recursive: true }),
    fs.mkdir(env.uploadsDir, { recursive: true }),
    fs.mkdir(env.processedDir, { recursive: true }),
  ]);

  const app = createApp();

  app.listen(env.PORT, () => {
    if (!env.isGeminiConfigured) {
      logger.warn(
        'GEMINI_API_KEY is missing or still set to a placeholder in backend/.env. AI features will return 503 until configured.'
      );
    }
    logger.info(`KnowledgeOS Backend running on http://localhost:${env.PORT}`, {
      environment: env.NODE_ENV,
      frontendUrl: env.FRONTEND_URL,
      aiConfigured: env.isGeminiConfigured,
      aiModel: env.GEMINI_MODEL,
      storageMode: 'local-json-dev',
    });
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start KnowledgeOS Backend', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
