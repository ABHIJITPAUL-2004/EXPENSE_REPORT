import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import { decimalToIntegerString } from '../utils/minorUnits.js';

function sumByType(type) {
  return {
    $sum: {
      $cond: [
        { $eq: ['$type', type] },
        { $toDecimal: { $toLong: '$amountMinor' } },
        { $toDecimal: 0 },
      ],
    },
  };
}

function completeTrendPeriods(rows, fromDate, toDate, granularity) {
  if (rows.length === 0) return [];

  const valuesByPeriod = new Map(rows.map((item) => [item._id, {
    incomeMinor: decimalToIntegerString(item.incomeMinor),
    expenseMinor: decimalToIntegerString(item.expenseMinor),
  }]));
  const start = granularity === 'day'
    ? new Date(`${fromDate}T00:00:00.000Z`)
    : new Date(`${fromDate.slice(0, 7)}-01T00:00:00.000Z`);
  const end = granularity === 'day'
    ? new Date(`${toDate}T00:00:00.000Z`)
    : new Date(`${toDate.slice(0, 7)}-01T00:00:00.000Z`);
  const periods = [];

  for (const cursor = start; cursor <= end;) {
    const period = granularity === 'day'
      ? cursor.toISOString().slice(0, 10)
      : cursor.toISOString().slice(0, 7);
    periods.push({
      period,
      ...(valuesByPeriod.get(period) || { incomeMinor: '0', expenseMinor: '0' }),
    });
    if (granularity === 'day') cursor.setUTCDate(cursor.getUTCDate() + 1);
    else cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return periods;
}

export async function getReportSummary(request, response) {
  const today = new Date().toISOString().slice(0, 10);
  const defaultFromDate = `${today.slice(0, 7)}-01`;
  const fromDate = request.validatedQuery.fromDate || defaultFromDate;
  const toDate = request.validatedQuery.toDate || today;
  const start = new Date(`${fromDate}T00:00:00.000Z`);
  const end = new Date(new Date(`${toDate}T00:00:00.000Z`).getTime() + 86400000);
  const granularity = fromDate.slice(0, 7) === toDate.slice(0, 7) ? 'day' : 'month';
  const userId = new mongoose.Types.ObjectId(request.auth.userId);

  const [result] = await Transaction.aggregate([
    { $match: { userId, date: { $gte: start, $lt: end } } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              incomeMinor: sumByType('income'),
              expenseMinor: sumByType('expense'),
              transactionCount: { $sum: 1 },
            },
          },
        ],
        categoryExpenses: [
          { $match: { type: 'expense' } },
          {
            $group: {
              _id: '$category',
              amountMinor: { $sum: { $toDecimal: { $toLong: '$amountMinor' } } },
              transactionCount: { $sum: 1 },
            },
          },
          { $sort: { amountMinor: -1, _id: 1 } },
        ],
        trend: [
          {
            $group: {
              _id: {
                $dateToString: {
                  format: granularity === 'day' ? '%Y-%m-%d' : '%Y-%m',
                  date: '$date',
                  timezone: 'UTC',
                },
              },
              incomeMinor: sumByType('income'),
              expenseMinor: sumByType('expense'),
            },
          },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ]);

  const totals = result.totals[0] || { incomeMinor: 0, expenseMinor: 0, transactionCount: 0 };
  const incomeMinor = decimalToIntegerString(totals.incomeMinor);
  const expenseMinor = decimalToIntegerString(totals.expenseMinor);

  return response.status(200).json({
    period: { fromDate, toDate },
    totals: {
      incomeMinor,
      expenseMinor,
      netMinor: (BigInt(incomeMinor) - BigInt(expenseMinor)).toString(),
      transactionCount: totals.transactionCount,
    },
    categoryExpenses: result.categoryExpenses.map((item) => ({
      category: item._id,
      amountMinor: decimalToIntegerString(item.amountMinor),
      transactionCount: item.transactionCount,
    })),
    trend: {
      granularity,
      periods: completeTrendPeriods(result.trend, fromDate, toDate, granularity),
    },
  });
}
