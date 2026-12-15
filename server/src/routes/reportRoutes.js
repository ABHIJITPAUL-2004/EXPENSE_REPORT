import { Router } from 'express';
import { getReportSummary } from '../controllers/reportController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateQuery } from '../middleware/validateQuery.js';
import { reportDateQuerySchema } from '../validators/reportSchemas.js';

const router = Router();

router.get('/summary', authenticate, validateQuery(reportDateQuerySchema), getReportSummary);

export default router;
