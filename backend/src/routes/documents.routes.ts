import { Router } from 'express';
import {
  deleteDocument,
  downloadDocument,
  downloadSummaryPdf,
  getDocument,
  listDocuments,
  retryDocument,
  updateDocument,
  updateDocumentSummary,
  uploadDocuments,
  uploadMiddleware,
} from '../controllers/documents.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { updateDocumentSchema, updateDocumentSummarySchema } from '../validators/domain.validators.js';

const router = Router();
router.use(requireAuth);

router.get('/', listDocuments);
router.post('/upload', uploadMiddleware.array('files', 10), uploadDocuments);
router.get('/:id', getDocument);
router.post('/:id/retry', retryDocument);
router.get('/:id/download', downloadDocument);
router.get('/:id/summary/pdf', downloadSummaryPdf);
router.put('/:id/summary', validateBody(updateDocumentSummarySchema), updateDocumentSummary);
router.patch('/:id', validateBody(updateDocumentSchema), updateDocument);
router.delete('/:id', deleteDocument);

export default router;
