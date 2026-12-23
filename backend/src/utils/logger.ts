import { env } from '../config/env.js';

function formatMessage(level: string, message: string, meta?: Record<string, unknown>): string {
  const ts = new Date().toISOString();
  const base = `[${ts}] [${level}] ${message}`;
  if (!meta || Object.keys(meta).length === 0) return base;
  return `${base} ${JSON.stringify(meta)}`;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    console.log(formatMessage('INFO', message, meta));
  },
  warn(message: string, meta?: Record<string, unknown>) {
    console.warn(formatMessage('WARN', message, meta));
  },
  error(message: string, meta?: Record<string, unknown>) {
    console.error(formatMessage('ERROR', message, meta));
  },
  debug(message: string, meta?: Record<string, unknown>) {
    if (!env.isProduction) {
      console.debug(formatMessage('DEBUG', message, meta));
    }
  },
};
