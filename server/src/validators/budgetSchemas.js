import { z } from 'zod';
import { expenseCategories } from '../models/Transaction.js';
import { monthSchema } from './dashboardSchemas.js';

export const budgetMonthQuerySchema = z.object({ month: monthSchema.optional() }).strict();

const currentUtcMonth = () => new Date().toISOString().slice(0, 7);

export const createBudgetSchema = z.object({
  month: monthSchema.refine((month) => month >= currentUtcMonth(), 'Budgets can only be created for the current or a future month.'),
  category: z.enum(expenseCategories),
  amountMinor: z.number().int().positive().safe(),
}).strict();

export const updateBudgetSchema = z.object({
  amountMinor: z.number().int().positive().safe(),
}).strict();
