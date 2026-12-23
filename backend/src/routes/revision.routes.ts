import { Router } from 'express';
import {
  createRevision,
  deleteRevision,
  listRevisions,
  updateRevision,
} from '../controllers/revision.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { revisionCreateSchema, revisionUpdateSchema } from '../validators/domain.validators.js';

const router = Router();
router.use(requireAuth);

router.get('/', listRevisions);
router.post('/', validateBody(revisionCreateSchema), createRevision);
router.patch('/:id', validateBody(revisionUpdateSchema), updateRevision);
router.delete('/:id', deleteRevision);

export default router;
