import { Router } from 'express';
import {
  createBudget,
  deleteBudget,
  listBudgets,
  updateBudget,
} from '../controllers/budgetController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validateBody.js';
import { validateQuery } from '../middleware/validateQuery.js';
import {
  budgetMonthQuerySchema,
  createBudgetSchema,
  updateBudgetSchema,
} from '../validators/budgetSchemas.js';

const router = Router();

router.use(authenticate);
router.get('/', validateQuery(budgetMonthQuerySchema), listBudgets);
router.post('/', validateBody(createBudgetSchema), createBudget);
router.patch('/:budgetId', validateBody(updateBudgetSchema), updateBudget);
router.delete('/:budgetId', deleteBudget);

export default router;
