import { z } from 'zod';
import { expenseCategories } from '../models/Transaction.js';
import { monthSchema } from './dashboardSchemas.js';

export const budgetMonthQuerySchema = z.object({ month: monthSchema.optional() }).strict();

export const createBudgetSchema = z.object({
  month: monthSchema,
  category: z.enum(expenseCategories),
  amountMinor: z.number().int().positive().safe(),
}).strict();

export const updateBudgetSchema = z.object({
  amountMinor: z.number().int().positive().safe(),
}).strict();
