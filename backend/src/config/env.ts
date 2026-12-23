import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env reliably regardless of working directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z
    .string()
    .trim()
    .transform((val) => val.replace(/^models\//i, '') || 'gemini-3.5-flash-lite')
    .default('gemini-3.5-flash-lite'),
  MAX_FILE_SIZE_MB: z.coerce.number().positive().default(15),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const projectRoot = path.resolve(__dirname, '../../../');

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isGeminiConfigured: Boolean(
    parsed.data.GEMINI_API_KEY &&
      parsed.data.GEMINI_API_KEY.trim().length > 10 &&
      !parsed.data.GEMINI_API_KEY.includes('YOUR_GEMINI_API_KEY')
  ),
  storageRoot: path.join(projectRoot, 'storage'),
  dataDir: path.join(projectRoot, 'storage', 'data'),
  uploadsDir: path.join(projectRoot, 'storage', 'uploads'),
  processedDir: path.join(projectRoot, 'storage', 'processed'),
};
