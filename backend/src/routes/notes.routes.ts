import { Router } from 'express';
import { createNote, deleteNote, listNotes, updateNote } from '../controllers/notes.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { noteCreateSchema, noteUpdateSchema } from '../validators/domain.validators.js';

const router = Router();
router.use(requireAuth);

router.get('/', listNotes);
router.post('/', validateBody(noteCreateSchema), createNote);
router.patch('/:id', validateBody(noteUpdateSchema), updateNote);
router.delete('/:id', deleteNote);

export default router;
