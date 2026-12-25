import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { repositories } from '../repositories/index.js';
import {
  deleteProcessedDocumentText,
  getProcessedDocumentText,
  processDocumentPipeline,
} from '../services/documents/processor.service.js';
import { generateStudyPdfBuffer } from '../services/documents/pdfExport.service.js';
import { DocumentRecord, SummaryMode } from '../types/models.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { getParam } from '../utils/params.js';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md', '.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/octet-stream', // Some browsers send this for .md
]);

const storage = multer.diskStorage({
  destination: async (req, _file, cb) => {
    try {
      const userId = req.user?.id || 'anonymous';
      const userDir = path.join(env.uploadsDir, userId);
      await fs.mkdir(userDir, { recursive: true });
      cb(null, userDir);
    } catch (err) {
      cb(err as Error, '');
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `${uuidv4()}${ext}`;
    cb(null, safeName);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new AppError('Unsupported file type. Allowed: PDF, DOCX, TXT, MD', 400, 'INVALID_FILE_TYPE'));
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new AppError('Invalid file MIME type', 400, 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

export async function listDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const { search, tag, collection, folder, status } = req.query as Record<string, string | undefined>;
    let docs = await repositories.documents.findByUser(userId);

    if (search) {
      const q = search.toLowerCase();
      docs = docs.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.originalName.toLowerCase().includes(q) ||
          d.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (tag) {
      docs = docs.filter((d) => d.tags.some((t) => t.toLowerCase() === tag.toLowerCase()));
    }
    if (collection) {
      docs = docs.filter((d) => d.collection.toLowerCase() === collection.toLowerCase());
    }
    if (folder) {
      docs = docs.filter((d) => d.folder.toLowerCase() === folder.toLowerCase());
    }
    if (status) {
      docs = docs.filter((d) => d.status === status);
    }

    res.status(200).json({ success: true, data: { documents: docs } });
  } catch (err) {
    next(err);
  }
}

export async function uploadDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      throw new AppError('Please select at least one file to upload', 400, 'NO_FILES_UPLOADED');
    }

    const collection = (req.body.collection as string)?.trim() || 'General';
    const folder = (req.body.folder as string)?.trim() || 'Root';
    const rawTags = (req.body.tags as string) || '';
    const tags = rawTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const existingDocs = await repositories.documents.findByUser(userId);
    const processedDocs: DocumentRecord[] = [];
    const warnings: string[] = [];
    const now = new Date().toISOString();

    for (const file of files) {
      const fileBuffer = await fs.readFile(file.path);
      const contentHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
      const duplicate = existingDocs.find(
        (d) =>
          (d.contentHash && d.contentHash === contentHash) ||
          (d.originalName.toLowerCase() === file.originalname.toLowerCase() &&
            d.sizeBytes === file.size)
      );
      if (duplicate) {
        warnings.push(
          `"${file.originalname}" matches an existing document ("${duplicate.title}"). Uploaded as a separate copy.`
        );
      }

      const ext = path.extname(file.originalname).toLowerCase();
      const baseTitle = path.basename(file.originalname, ext);
      const doc: DocumentRecord = {
        id: uuidv4(),
        userId,
        title: baseTitle,
        originalName: file.originalname,
        mimeType: file.mimetype,
        extension: ext,
        sizeBytes: file.size,
        storagePath: file.path,
        contentHash,
        status: 'Uploaded',
        pageCount: 0,
        wordCount: 0,
        chunkCount: 0,
        extractedTextPreview: '',
        tags,
        collection,
        folder,
        createdAt: now,
        updatedAt: now,
      };

      await repositories.documents.create(doc);
      await repositories.activities.create({
        id: uuidv4(),
        userId,
        type: 'document_uploaded',
        title: `Uploaded "${doc.title}"`,
        metadata: { documentId: doc.id, sizeBytes: doc.sizeBytes },
        createdAt: now,
      });

      const finalDoc = await processDocumentPipeline(doc);
      processedDocs.push(finalDoc);
    }

    res.status(201).json({
      success: true,
      data: { documents: processedDocs, warnings },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const doc = await repositories.documents.findById(id, userId);
    if (!doc) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    const processed = await getProcessedDocumentText(doc.id);
    res.status(200).json({
      success: true,
      data: {
        document: doc,
        content: processed?.fullText ?? doc.extractedTextPreview,
        pages: processed?.pages ?? [],
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function retryDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const doc = await repositories.documents.findById(id, userId);
    if (!doc) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    const updated = await processDocumentPipeline(doc);
    res.status(200).json({ success: true, data: { document: updated } });
  } catch (err) {
    next(err);
  }
}

export async function downloadDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const doc = await repositories.documents.findById(id, userId);
    if (!doc) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    const resolvedUploadRoot = path.resolve(env.uploadsDir, userId);
    const resolvedFilePath = path.resolve(doc.storagePath);
    if (!resolvedFilePath.startsWith(resolvedUploadRoot + path.sep)) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }

    await fs.access(resolvedFilePath);
    res.download(resolvedFilePath, doc.originalName);
  } catch (err) {
    next(err);
  }
}

export async function updateDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const updated = await repositories.documents.update(id, userId, req.body);
    if (!updated) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { document: updated } });
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const doc = await repositories.documents.findById(id, userId);
    if (!doc) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    await repositories.documents.delete(id, userId);
    await repositories.chunks.deleteByDocument(id, userId);
    await repositories.graph.deleteByDocument(userId, id);
    await deleteProcessedDocumentText(id);
    await fs.unlink(doc.storagePath).catch(() => undefined);

    res.status(200).json({ success: true, data: { message: 'Document deleted' } });
  } catch (err) {
    next(err);
  }
}

const SUMMARY_MODE_LABELS: Record<SummaryMode, string> = {
  quick: 'Quick Summary',
  detailed: 'Detailed Summary',
  exam_prep: 'Exam Preparation Summary',
  chapter_wise: 'Chapter-wise Summary',
  complete_notes: 'Complete Study Notes',
  custom: 'Custom Summary',
};

export async function updateDocumentSummary(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const { mode, content, keyTakeaways } = req.body as {
      mode: SummaryMode;
      content: string;
      keyTakeaways?: string[];
    };

    const doc = await repositories.documents.findById(id, userId);
    if (!doc) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    const existingTakeaways = doc.summaries?.[mode]?.keyTakeaways ?? [];
    const savedTakeaways = keyTakeaways ?? existingTakeaways;
    const updatedSummaries = {
      ...(doc.summaries ?? {}),
      [mode]: {
        mode,
        content,
        keyTakeaways: savedTakeaways,
        updatedAt: new Date().toISOString(),
      },
    };

    const updated = await repositories.documents.update(id, userId, {
      summaries: updatedSummaries,
      summary: content,
    });

    res.status(200).json({
      success: true,
      data: { document: updated, savedSummary: updatedSummaries[mode] },
    });
  } catch (err) {
    next(err);
  }
}

// Bounded user-scoped in-memory cache so repeated PDF downloads do not regenerate or save temp files
const PDF_CACHE_MAX_ENTRIES = 12;
const pdfCache = new Map<string, Buffer>();

export async function downloadSummaryPdf(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const rawMode = String(req.query.mode || 'detailed') as SummaryMode;
    const mode: SummaryMode = rawMode in SUMMARY_MODE_LABELS ? rawMode : 'detailed';

    const doc = await repositories.documents.findById(id, userId);
    if (!doc) {
      throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    }

    const saved = doc.summaries?.[mode];
    const markdownContent = saved?.content ?? (mode === 'detailed' ? doc.summary : undefined);
    if (!markdownContent) {
      throw new AppError(
        `No saved "${SUMMARY_MODE_LABELS[mode]}" found for this document. Generate it first.`,
        404,
        'SUMMARY_NOT_FOUND'
      );
    }

    const payload = {
      title: `${doc.title} — ${SUMMARY_MODE_LABELS[mode]}`,
      subtitle: `Source: ${doc.originalName}  •  ${doc.processedPages ?? doc.pageCount}/${doc.pageCount} pages processed`,
      markdownContent,
      keyTakeaways: saved?.keyTakeaways,
      coverageReport: saved?.coverageReport,
    };

    const cacheHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(payload))
      .digest('hex');
    const cacheKey = `${userId}:${doc.id}:${mode}:${cacheHash}`;

    let pdfBuffer = pdfCache.get(cacheKey);
    if (!pdfBuffer) {
      pdfBuffer = await generateStudyPdfBuffer(payload);
      if (pdfBuffer.subarray(0, 5).toString() !== '%PDF-') {
        throw new AppError('Generated PDF failed header validation.', 500, 'PDF_INVALID');
      }
      if (pdfCache.size >= PDF_CACHE_MAX_ENTRIES) {
        const oldestKey = pdfCache.keys().next().value;
        if (oldestKey) pdfCache.delete(oldestKey);
      }
      pdfCache.set(cacheKey, pdfBuffer);
    }

    const safeFileName = `${doc.title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 50)}_${mode}.pdf`;
    const coverageCount = saved?.coverageReport?.length ?? 0;
    const coveredCount =
      saved?.coverageReport?.filter((c) => c.generated && c.includedInDownload).length ?? 0;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('X-PDF-Coverage', `${coveredCount}/${coverageCount}`);
    res.status(200).send(pdfBuffer);
  } catch (err) {
    logger.error('Summary PDF export failed', {
      documentId: getParam(req),
      mode: String(req.query.mode || 'detailed'),
      error: err instanceof Error ? err.message : String(err),
    });
    next(err);
  }
}
