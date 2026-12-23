import { Router } from 'express';
import { generateQuiz } from '../controllers/ai.controller.js';
import { deleteQuiz, listQuizzes, submitQuizAttempt } from '../controllers/quizzes.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { aiQuizSchema, quizAttemptSchema } from '../validators/domain.validators.js';

const router = Router();
router.use(requireAuth);

router.get('/', listQuizzes);
router.post('/', validateBody(aiQuizSchema), generateQuiz);
router.delete('/:id', deleteQuiz);
router.post('/:id/attempts', validateBody(quizAttemptSchema), submitQuizAttempt);

export default router;
