import { Router } from 'express';
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
} from '../controllers/transactionController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validateBody.js';
import { validateQuery } from '../middleware/validateQuery.js';
import {
  createTransactionSchema,
  transactionFilterSchema,
  updateTransactionSchema,
} from '../validators/transactionSchemas.js';

const router = Router();

router.use(authenticate);
router.get('/', validateQuery(transactionFilterSchema), listTransactions);
router.post('/', validateBody(createTransactionSchema), createTransaction);
router.patch('/:transactionId', validateBody(updateTransactionSchema), updateTransaction);
router.delete('/:transactionId', deleteTransaction);

export default router;
