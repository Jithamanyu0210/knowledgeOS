import { Router } from 'express';
import {
  chat,
  compareDocuments,
  deleteConversation,
  explainConcept,
  exportPdfEndpoint,
  extractAllConceptsEndpoint,
  extractConceptsEndpoint,
  generateFlashcards,
  generateLastMinuteNotesEndpoint,
  generateQuiz,
  generateRevisionPlanEndpoint,
  getConversation,
  listConversations,
  renameConversation,
  summarizeDocument,
} from '../controllers/ai.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import {
  aiChatSchema,
  aiCompareSchema,
  aiExplainSchema,
  aiExportPdfSchema,
  aiExtractConceptsSchema,
  aiFlashcardsSchema,
  aiLastMinuteNotesSchema,
  aiQuizSchema,
  aiRevisionPlanSchema,
  aiSummarizeSchema,
  conversationRenameSchema,
} from '../validators/domain.validators.js';

const router = Router();
router.use(requireAuth);

router.get('/conversations', listConversations);
router.get('/conversations/:id', getConversation);
router.patch('/conversations/:id', validateBody(conversationRenameSchema), renameConversation);
router.delete('/conversations/:id', deleteConversation);

router.post('/chat', validateBody(aiChatSchema), chat);
router.post('/summarize', validateBody(aiSummarizeSchema), summarizeDocument);
router.post('/explain', validateBody(aiExplainSchema), explainConcept);
router.post('/quiz', validateBody(aiQuizSchema), generateQuiz);
router.post('/flashcards', validateBody(aiFlashcardsSchema), generateFlashcards);
router.post('/last-minute-notes', validateBody(aiLastMinuteNotesSchema), generateLastMinuteNotesEndpoint);
router.post('/revision-plan', validateBody(aiRevisionPlanSchema), generateRevisionPlanEndpoint);
router.post('/compare', validateBody(aiCompareSchema), compareDocuments);
router.post('/extract-concepts', validateBody(aiExtractConceptsSchema), extractConceptsEndpoint);
router.post('/extract-all-concepts', extractAllConceptsEndpoint);
router.post('/export-pdf', validateBody(aiExportPdfSchema), exportPdfEndpoint);

export default router;
