import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

/**
 * @development-only
 * Temporary local JSON file persistence layer with serialized write locks
 * and atomic temp-file writes. Designed to be replaced by MongoDB Atlas repositories.
 */
export class JsonStore<T> {
  private readonly filePath: string;
  private readonly schema: z.ZodType<T[]>;
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(fileName: string, itemSchema: z.ZodType<T>) {
    this.filePath = path.join(env.dataDir, fileName);
    this.schema = z.array(itemSchema);
  }

  private async ensureFile(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      await fs.access(this.filePath);
    } catch {
      await this.atomicWrite([]);
    }
  }

  private async atomicWrite(items: T[]): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const tempPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    const payload = JSON.stringify(items, null, 2);
    await fs.writeFile(tempPath, payload, 'utf-8');

    // Retry briefly on Windows in case AV/indexer holds a brief lock during rename
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await fs.rename(tempPath, this.filePath);
        return;
      } catch (err) {
        lastError = err;
        await new Promise((r) => setTimeout(r, 30 * (attempt + 1)));
      }
    }
    // Cleanup temp file if rename still failed
    await fs.unlink(tempPath).catch(() => undefined);
    throw lastError;
  }

  public async readAll(): Promise<T[]> {
    // Wait for pending writes so reads see consistent committed state
    await this.writeQueue.catch(() => undefined);
    await this.ensureFile();
    const raw = await fs.readFile(this.filePath, 'utf-8');
    if (!raw.trim()) return [];
    try {
      const parsedJson = JSON.parse(raw);
      const validated = this.schema.safeParse(parsedJson);
      if (!validated.success) {
        logger.warn(`Validation warning in ${path.basename(this.filePath)}`, {
          issues: validated.error.issues.slice(0, 3),
        });
        return Array.isArray(parsedJson) ? (parsedJson as T[]) : [];
      }
      return validated.data;
    } catch (err) {
      logger.error(`Failed to parse JSON store ${path.basename(this.filePath)}`, {
        error: err instanceof Error ? err.message : String(err),
      });
      throw new Error(`Corrupted local data store: ${path.basename(this.filePath)}`);
    }
  }

  public async mutate<R>(fn: (items: T[]) => { items: T[]; result: R } | Promise<{ items: T[]; result: R }>): Promise<R> {
    const task = this.writeQueue.then(async () => {
      await this.ensureFile();
      const raw = await fs.readFile(this.filePath, 'utf-8');
      const current: T[] = raw.trim() ? (JSON.parse(raw) as T[]) : [];
      const { items, result } = await fn(current);
      await this.atomicWrite(items);
      return result;
    });

    // Keep queue alive even if one mutation rejects
    this.writeQueue = task.catch(() => undefined);
    return task;
  }
}
