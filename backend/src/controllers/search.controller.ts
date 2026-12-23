import { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { repositories } from '../repositories/index.js';
import { cosineSimilarity, embeddingProvider } from '../services/embeddings/embedding.service.js';
import { retrieveRelevantChunks } from '../services/rag/rag.service.js';

export interface SemanticSearchResult {
  id: string;
  sourceType: 'document' | 'note';
  sourceId: string;
  title: string;
  excerpt: string;
  pageNumber?: number;
  score: number;
  tags: string[];
}

export async function semanticSearch(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    if (!q) {
      const history = await repositories.searchHistory.findByUser(userId, 12);
      res.status(200).json({ success: true, data: { results: [], history } });
      return;
    }

    const [chunkHits, notes, queryEmbedding] = await Promise.all([
      retrieveRelevantChunks({
        userId,
        query: q,
        topK: 10,
        minScore: 0.12,
      }),
      repositories.notes.findByUser(userId),
      embeddingProvider.embedText(q),
    ]);

    const docResults: SemanticSearchResult[] = chunkHits.map((c, idx) => ({
      id: `doc-${c.documentId}-${c.pageNumber}-${idx}`,
      sourceType: 'document',
      sourceId: c.documentId,
      title: c.documentTitle,
      excerpt: c.content.slice(0, 300) + (c.content.length > 300 ? '...' : ''),
      pageNumber: c.pageNumber,
      score: Number(c.score.toFixed(4)),
      tags: [],
    }));

    // Embed notes on the fly for true semantic search across notes too
    const noteResults: SemanticSearchResult[] = [];
    if (notes.length > 0) {
      const noteTexts = notes.map((n) => `${n.title}\n${n.content.slice(0, 1200)}`);
      const noteEmbeddings = await embeddingProvider.embedBatch(noteTexts);
      notes.forEach((note, i) => {
        const sim = cosineSimilarity(queryEmbedding, noteEmbeddings[i] ?? []);
        if (sim >= 0.12) {
          noteResults.push({
            id: `note-${note.id}`,
            sourceType: 'note',
            sourceId: note.id,
            title: note.title,
            excerpt: note.content.slice(0, 300) + (note.content.length > 300 ? '...' : ''),
            score: Number(sim.toFixed(4)),
            tags: note.tags,
          });
        }
      });
    }

    const results = [...docResults, ...noteResults]
      .sort((a, b) => b.score - a.score)
      .slice(0, 15);

    await repositories.searchHistory.create({
      id: uuidv4(),
      userId,
      query: q,
      resultCount: results.length,
      createdAt: new Date().toISOString(),
    });

    const history = await repositories.searchHistory.findByUser(userId, 12);

    res.status(200).json({
      success: true,
      data: { results, history },
    });
  } catch (err) {
    next(err);
  }
}
