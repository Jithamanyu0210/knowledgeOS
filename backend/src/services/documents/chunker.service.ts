import { DocumentPage } from '../../types/models.js';

export interface TextChunk {
  chunkIndex: number;
  pageNumber: number;
  content: string;
}

export function chunkDocumentPages(
  pages: DocumentPage[],
  maxChunkChars = 750,
  overlapChars = 120
): TextChunk[] {
  const chunks: TextChunk[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const text = page.text.trim();
    if (!text) continue;

    if (text.length <= maxChunkChars) {
      chunks.push({
        chunkIndex: chunkIndex++,
        pageNumber: page.pageNumber,
        content: text,
      });
      continue;
    }

    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + maxChunkChars, text.length);

      if (end < text.length) {
        const lastPeriod = text.lastIndexOf('.', end);
        const lastNewline = text.lastIndexOf('\n', end);
        const lastSpace = text.lastIndexOf(' ', end);
        const boundary = Math.max(lastPeriod, lastNewline);
        if (boundary > start + maxChunkChars * 0.5) {
          end = boundary + 1;
        } else if (lastSpace > start + maxChunkChars * 0.5) {
          end = lastSpace;
        }
      }

      const slice = text.slice(start, end).trim();
      if (slice.length > 20 || chunks.length === 0) {
        chunks.push({
          chunkIndex: chunkIndex++,
          pageNumber: page.pageNumber,
          content: slice,
        });
      }

      if (end >= text.length) break;
      const nextStart = Math.max(start + 1, end - overlapChars);
      start = nextStart;
    }
  }

  return chunks;
}
