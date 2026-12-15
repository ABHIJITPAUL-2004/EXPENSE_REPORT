import { Router } from 'express';
import { getDashboardSummary } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateQuery } from '../middleware/validateQuery.js';
import { dashboardQuerySchema } from '../validators/dashboardSchemas.js';

const router = Router();

router.get('/summary', authenticate, validateQuery(dashboardQuerySchema), getDashboardSummary);

export default router;
