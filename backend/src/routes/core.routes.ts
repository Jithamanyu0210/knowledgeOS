import { Router } from 'express';
import { getAnalyticsOverview } from '../controllers/analytics.controller.js';
import { getGraph } from '../controllers/graph.controller.js';
import { semanticSearch } from '../controllers/search.controller.js';
import { getSettings, getUsage, updateSettings } from '../controllers/settings.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { settingsUpdateSchema } from '../validators/domain.validators.js';

export const searchRouter = Router();
searchRouter.use(requireAuth);
searchRouter.get('/semantic', semanticSearch);

export const graphRouter = Router();
graphRouter.use(requireAuth);
graphRouter.get('/', getGraph);

export const analyticsRouter = Router();
analyticsRouter.use(requireAuth);
analyticsRouter.get('/overview', getAnalyticsOverview);

export const settingsRouter = Router();
settingsRouter.use(requireAuth);
settingsRouter.get('/', getSettings);
settingsRouter.patch('/', validateBody(settingsUpdateSchema), updateSettings);

export const usageRouter = Router();
usageRouter.use(requireAuth);
usageRouter.get('/', getUsage);
