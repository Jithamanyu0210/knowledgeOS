import fs from 'node:fs/promises';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../../config/env.js';
import { repositories } from '../../repositories/index.js';
import { DocumentChunk, DocumentPage, DocumentRecord } from '../../types/models.js';
import { logger } from '../../utils/logger.js';
import { embeddingProvider } from '../embeddings/embedding.service.js';
import { chunkDocumentPages } from './chunker.service.js';
import { extractDocumentText } from './extractor.service.js';

export interface ProcessedDocumentPayload {
  documentId: string;
  pages: DocumentPage[];
  fullText: string;
}

export async function getProcessedDocumentText(documentId: string): Promise<ProcessedDocumentPayload | null> {
  const filePath = path.join(env.processedDir, `${documentId}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw) as ProcessedDocumentPayload;
  } catch {
    return null;
  }
}

export async function deleteProcessedDocumentText(documentId: string): Promise<void> {
  const filePath = path.join(env.processedDir, `${documentId}.json`);
  await fs.unlink(filePath).catch(() => undefined);
}

export async function processDocumentPipeline(doc: DocumentRecord): Promise<DocumentRecord> {
  await repositories.documents.update(doc.id, doc.userId, {
    status: 'Processing',
    errorMessage: undefined,
  });

  try {
    const extracted = await extractDocumentText(doc.storagePath, doc.extension);
    if (!extracted.fullText) {
      throw new Error('No readable text could be extracted from this file');
    }

    await fs.mkdir(env.processedDir, { recursive: true });
    const processedPath = path.join(env.processedDir, `${doc.id}.json`);
    const payload: ProcessedDocumentPayload = {
      documentId: doc.id,
      pages: extracted.pages,
      fullText: extracted.fullText,
    };
    await fs.writeFile(processedPath, JSON.stringify(payload, null, 2), 'utf-8');

    const rawChunks = chunkDocumentPages(extracted.pages);
    const embeddings = await embeddingProvider.embedBatch(rawChunks.map((c) => c.content));

    const chunkRecords: DocumentChunk[] = rawChunks.map((chunk, i) => ({
      id: uuidv4(),
      documentId: doc.id,
      userId: doc.userId,
      chunkIndex: chunk.chunkIndex,
      pageNumber: chunk.pageNumber,
      content: chunk.content,
      embedding: embeddings[i] ?? [],
    }));

    await repositories.chunks.replaceForDocument(doc.id, doc.userId, chunkRecords);

    const preview =
      extracted.fullText.slice(0, 600) + (extracted.fullText.length > 600 ? '...' : '');

    const updated = await repositories.documents.update(doc.id, doc.userId, {
      status: 'Completed',
      pageCount: extracted.pageCount,
      processedPages: extracted.pages.length,
      wordCount: extracted.wordCount,
      chunkCount: chunkRecords.length,
      emptyPages: extracted.emptyPages,
      extractionWarning: extracted.extractionWarning,
      extractedTextPreview: preview,
      lastProcessedAt: new Date().toISOString(),
    });

    await repositories.activities.create({
      id: uuidv4(),
      userId: doc.userId,
      type: 'document_processed',
      title: `Processed "${doc.title}" (${chunkRecords.length} chunks indexed)`,
      metadata: { documentId: doc.id, pageCount: extracted.pageCount },
      createdAt: new Date().toISOString(),
    });

    logger.info('Document processing completed', {
      documentId: doc.id,
      chunks: chunkRecords.length,
    });

    return updated ?? doc;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Document processing failed';
    logger.error('Document processing failed', { documentId: doc.id, error: errorMessage });
    const failed = await repositories.documents.update(doc.id, doc.userId, {
      status: 'Failed',
      errorMessage,
    });
    return failed ?? { ...doc, status: 'Failed', errorMessage };
  }
}
