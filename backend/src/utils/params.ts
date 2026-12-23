import { Request } from 'express';
import { AppError } from './errors.js';

export function getParam(req: Request, key = 'id'): string {
  const val = req.params[key];
  const resolved = Array.isArray(val) ? val[0] : val;
  if (!resolved) {
    throw new AppError(`Missing route parameter: ${key}`, 400, 'MISSING_PARAM');
  }
  return resolved;
}
