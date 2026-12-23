import { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { repositories } from '../repositories/index.js';
import { AppError } from '../utils/errors.js';
import { getParam } from '../utils/params.js';

export async function listNotes(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const { search, tag, documentId } = req.query as Record<string, string | undefined>;
    let notes = await repositories.notes.findByUser(userId);

    if (search) {
      const q = search.toLowerCase();
      notes = notes.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (tag) {
      notes = notes.filter((n) => n.tags.some((t) => t.toLowerCase() === tag.toLowerCase()));
    }
    if (documentId) {
      notes = notes.filter((n) => n.linkedDocumentIds.includes(documentId));
    }

    res.status(200).json({ success: true, data: { notes } });
  } catch (err) {
    next(err);
  }
}

export async function createNote(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const now = new Date().toISOString();
    const note = await repositories.notes.create({
      id: uuidv4(),
      userId,
      title: req.body.title,
      content: req.body.content,
      tags: req.body.tags ?? [],
      isPinned: Boolean(req.body.isPinned),
      linkedDocumentIds: req.body.linkedDocumentIds ?? [],
      createdAt: now,
      updatedAt: now,
    });

    await repositories.activities.create({
      id: uuidv4(),
      userId,
      type: 'note_created',
      title: `Created note "${note.title}"`,
      metadata: { noteId: note.id },
      createdAt: now,
    });

    res.status(201).json({ success: true, data: { note } });
  } catch (err) {
    next(err);
  }
}

export async function updateNote(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const updated = await repositories.notes.update(id, userId, req.body);
    if (!updated) {
      throw new AppError('Note not found', 404, 'NOTE_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { note: updated } });
  } catch (err) {
    next(err);
  }
}

export async function deleteNote(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = getParam(req);
    const deleted = await repositories.notes.delete(id, userId);
    if (!deleted) {
      throw new AppError('Note not found', 404, 'NOTE_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { message: 'Note deleted' } });
  } catch (err) {
    next(err);
  }
}
