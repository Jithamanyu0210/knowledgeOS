import { Router } from 'express';
import {
  createFocusSession,
  createHighlight,
  createManualRoadmap,
  deleteHighlight,
  deleteRoadmap,
  generateRoadmap,
  getMasteryMap,
  getTimeline,
  listFocusSessions,
  listHighlights,
  listRoadmaps,
  updateHighlight,
  updateRoadmap,
} from '../controllers/features.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();
router.use(requireAuth);

router.get('/timeline', getTimeline);

router.get('/highlights', listHighlights);
router.post('/highlights', createHighlight);
router.patch('/highlights/:id', updateHighlight);
router.delete('/highlights/:id', deleteHighlight);

router.get('/roadmaps', listRoadmaps);
router.post('/roadmaps/generate', generateRoadmap);
router.post('/roadmaps/manual', createManualRoadmap);
router.patch('/roadmaps/:id', updateRoadmap);
router.delete('/roadmaps/:id', deleteRoadmap);

router.get('/focus-sessions', listFocusSessions);
router.post('/focus-sessions', createFocusSession);

router.get('/mastery-map', getMasteryMap);

export default router;
