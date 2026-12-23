import { Router } from 'express';
import {
  createFlashcard,
  deleteFlashcard,
  listFlashcards,
  reviewFlashcard,
  updateFlashcard,
} from '../controllers/flashcards.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import {
  flashcardCreateSchema,
  flashcardReviewSchema,
  flashcardUpdateSchema,
} from '../validators/domain.validators.js';

const router = Router();
router.use(requireAuth);

router.get('/', listFlashcards);
router.post('/', validateBody(flashcardCreateSchema), createFlashcard);
router.patch('/:id', validateBody(flashcardUpdateSchema), updateFlashcard);
router.delete('/:id', deleteFlashcard);
router.post('/:id/review', validateBody(flashcardReviewSchema), reviewFlashcard);

export default router;
