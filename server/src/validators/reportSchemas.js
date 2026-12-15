import { z } from 'zod';
import { dateOnlySchema } from './transactionSchemas.js';

const maximumReportRangeDays = 3660;

export const reportDateQuerySchema = z.object({
  fromDate: dateOnlySchema.optional(),
  toDate: dateOnlySchema.optional(),
}).strict()
  .refine(
    ({ fromDate, toDate }) => (fromDate === undefined) === (toDate === undefined),
    { path: ['toDate'], message: 'Provide both fromDate and toDate, or omit both.' },
  )
  .refine(
    ({ fromDate, toDate }) => !fromDate || fromDate <= toDate,
    { path: ['toDate'], message: 'toDate must be the same as or later than fromDate.' },
  )
  .refine(
    ({ fromDate, toDate }) => !fromDate
      || (new Date(`${toDate}T00:00:00.000Z`) - new Date(`${fromDate}T00:00:00.000Z`)) <= maximumReportRangeDays * 86400000,
    { path: ['toDate'], message: 'Report date ranges cannot exceed 10 years.' },
  );
