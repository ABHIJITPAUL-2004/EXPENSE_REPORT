import { z } from 'zod';

export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must use YYYY-MM format.')
  .refine((value) => {
    const date = new Date(`${value}-01T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 7) === value;
  }, 'Enter a valid calendar month.');

export const dashboardQuerySchema = z.object({ month: monthSchema.optional() }).strict();
