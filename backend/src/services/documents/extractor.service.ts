import fs from 'node:fs/promises';
import path from 'node:path';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import { DocumentPage } from '../../types/models.js';
import { AppError } from '../../utils/errors.js';
import { geminiService } from '../ai/gemini.service.js';

export interface ExtractedDocumentContent {
  pages: DocumentPage[];
  fullText: string;
  pageCount: number;
  wordCount: number;
}

export function cleanText(input: string): string {
  return input
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractDocumentText(
  filePath: string,
  extension: string
): Promise<ExtractedDocumentContent> {
  const ext = extension.toLowerCase();

  if (ext === '.txt' || ext === '.md') {
    const raw = await fs.readFile(filePath, 'utf-8');
    const cleaned = cleanText(raw);
    const pages = splitIntoLogicalPages(cleaned, 2200);
    return buildResult(pages);
  }

  if (ext === '.docx') {
    const buffer = await fs.readFile(filePath);
    const result = await mammoth.extractRawText({ buffer });
    const cleaned = cleanText(result.value || '');
    const pages = splitIntoLogicalPages(cleaned, 2200);
    return buildResult(pages);
  }

  if (ext === '.pdf') {
    const buffer = await fs.readFile(filePath);
    const pdfBytes = new Uint8Array(buffer);
    const pages: DocumentPage[] = [];
    let currentPage = 0;

    // Extract text page-by-page using pdf-parse pagerender hook
    const parsed = await pdfParse(pdfBytes as unknown as Buffer, {
      pagerender: async (pageData) => {
        currentPage += 1;
        const textContent = await pageData.getTextContent();
        const items = textContent.items as Array<{ str?: string; hasEOL?: boolean }>;
        let pageText = '';
        for (const item of items) {
          pageText += item.str || '';
          pageText += item.hasEOL ? '\n' : ' ';
        }
        const cleanedPage = cleanText(pageText);
        if (cleanedPage) {
          pages.push({ pageNumber: currentPage, text: cleanedPage });
        }
        return cleanedPage;
      },
    });

    if (pages.length === 0 && parsed.text) {
      const cleaned = cleanText(parsed.text);
      return buildResult(splitIntoLogicalPages(cleaned, 2200));
    }

    return buildResult(pages);
  }

  if (ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp') {
    const buffer = await fs.readFile(filePath);
    const mimeType =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const analysis = await geminiService.analyzeImageWithGemini({
      userId: path.basename(path.dirname(filePath)) || 'anonymous',
      fileName: path.basename(filePath),
      mimeType,
      base64Data: buffer.toString('base64'),
    });

    const parts: string[] = [];
    if (analysis.description) parts.push(`Image Description:\n${analysis.description}`);
    if (analysis.extractedText) parts.push(`Extracted Text (OCR):\n${analysis.extractedText}`);
    if (analysis.diagramExplanation) {
      parts.push(`Diagram & Formula Explanation:\n${analysis.diagramExplanation}`);
    }
    if (analysis.concepts.length > 0) {
      parts.push(`Key Concepts:\n${analysis.concepts.map((c) => `- ${c}`).join('\n')}`);
    }
    if (analysis.studyNotes) parts.push(`Study Notes:\n${analysis.studyNotes}`);

    const combined = cleanText(parts.join('\n\n'));
    return buildResult([{ pageNumber: 1, text: combined || analysis.description || 'Image uploaded.' }]);
  }

  throw new AppError(`Unsupported file extension: ${path.extname(filePath)}`, 400, 'UNSUPPORTED_FILE');
}

function splitIntoLogicalPages(text: string, charsPerPage: number): DocumentPage[] {
  if (!text) return [];
  const paragraphs = text.split(/\n\n+/);
  const pages: DocumentPage[] = [];
  let buffer = '';
  let pageNumber = 1;

  for (const para of paragraphs) {
    if (buffer.length + para.length > charsPerPage && buffer.length > 0) {
      pages.push({ pageNumber, text: buffer.trim() });
      pageNumber += 1;
      buffer = para;
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
  }

  if (buffer.trim()) {
    pages.push({ pageNumber, text: buffer.trim() });
  }

  return pages;
}

function buildResult(pages: DocumentPage[]): ExtractedDocumentContent {
  const fullText = pages.map((p) => p.text).join('\n\n').trim();
  const wordCount = fullText ? fullText.split(/\s+/).filter(Boolean).length : 0;
  return {
    pages,
    fullText,
    pageCount: Math.max(1, pages.length),
    wordCount,
  };
}
