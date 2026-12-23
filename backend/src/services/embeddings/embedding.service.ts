import path from 'node:path';
import { env as hfEnv, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

export interface IEmbeddingProvider {
  readonly modelName: string;
  embedText(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
}

/**
 * Local Transformers.js embedding provider using Xenova/all-MiniLM-L6-v2.
 * Can be replaced with any external or GPU embedding provider via IEmbeddingProvider.
 */
export class TransformersEmbeddingProvider implements IEmbeddingProvider {
  public readonly modelName = 'Xenova/all-MiniLM-L6-v2';
  private extractorPromise: Promise<FeatureExtractionPipeline> | null = null;

  private async getExtractor(): Promise<FeatureExtractionPipeline> {
    if (!this.extractorPromise) {
      hfEnv.cacheDir = path.join(env.processedDir, 'hf-cache');
      hfEnv.allowLocalModels = true;
      logger.info('Loading local Transformers.js embedding model', { model: this.modelName });
      this.extractorPromise = pipeline('feature-extraction', this.modelName, {
        dtype: 'q8',
      }).catch((err) => {
        this.extractorPromise = null;
        throw err;
      });
    }
    return this.extractorPromise;
  }

  public async embedText(text: string): Promise<number[]> {
    const cleaned = text.trim() || 'empty';
    const extractor = await this.getExtractor();
    const output = await extractor(cleaned, { pooling: 'mean', normalize: true });
    return Array.from(output.data as Float32Array);
  }

  public async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const results: number[][] = [];
    for (const text of texts) {
      results.push(await this.embedText(text));
    }
    return results;
  }
}

export const embeddingProvider: IEmbeddingProvider = new TransformersEmbeddingProvider();

export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length === 0 || vecB.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
}
