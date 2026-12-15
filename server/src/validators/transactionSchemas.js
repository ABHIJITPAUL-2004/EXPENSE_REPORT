import { z } from 'zod';
import { isCategoryValidForType, transactionCategories } from '../models/Transaction.js';

export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format.')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Enter a valid calendar date.');

const transactionFields = {
  type: z.enum(['income', 'expense']),
  amountMinor: z.number().int().positive().safe(),
  category: z.enum(transactionCategories),
  date: dateOnlySchema,
  description: z.string().trim().max(280).optional(),
};

export const createTransactionSchema = z
  .object(transactionFields)
  .strict()
  .superRefine(({ type, category }, context) => {
    if (!isCategoryValidForType(type, category)) {
      context.addIssue({ code: 'custom', path: ['category'], message: `Choose a category available for ${type}.` });
    }
  })
  .transform((value) => ({ ...value, description: value.description ?? '' }));

export const updateTransactionSchema = z
  .object(transactionFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.')
  .superRefine(({ type, category }, context) => {
    if (type && category && !isCategoryValidForType(type, category)) {
      context.addIssue({ code: 'custom', path: ['category'], message: `Choose a category available for ${type}.` });
    }
  });

export const transactionFilterSchema = z
  .object({
    type: z.enum(['income', 'expense']).optional(),
    category: z.enum(transactionCategories).optional(),
    fromDate: dateOnlySchema.optional(),
    toDate: dateOnlySchema.optional(),
  })
  .strict()
  .refine(
    ({ fromDate, toDate }) => !fromDate || !toDate || fromDate <= toDate,
    { path: ['toDate'], message: 'toDate must be the same as or later than fromDate.' },
  );
