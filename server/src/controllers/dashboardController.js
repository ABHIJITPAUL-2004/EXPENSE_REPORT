import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import { decimalToIntegerString } from '../utils/minorUnits.js';

function serializeRecentTransaction(transaction) {
  return {
    id: transaction._id.toString(),
    type: transaction.type,
    amountMinor: transaction.amountMinor,
    category: transaction.category,
    date: transaction.date.toISOString().slice(0, 10),
    description: transaction.description,
  };
}

export async function getDashboardSummary(request, response) {
  const month = request.validatedQuery.month || new Date().toISOString().slice(0, 7);
  const monthStart = new Date(`${month}-01T00:00:00.000Z`);
  const nextMonthStart = new Date(monthStart);
  nextMonthStart.setUTCMonth(nextMonthStart.getUTCMonth() + 1);
  const userId = new mongoose.Types.ObjectId(request.auth.userId);

  const [result] = await Transaction.aggregate([
    { $match: { userId } },
    {
      $facet: {
        monthlyTotals: [
          { $match: { date: { $gte: monthStart, $lt: nextMonthStart } } },
          {
            $group: {
              _id: null,
              incomeMinor: {
                $sum: {
                  $cond: [
                    { $eq: ['$type', 'income'] },
                    { $toDecimal: { $toLong: '$amountMinor' } },
                    { $toDecimal: 0 },
                  ],
                },
              },
              expenseMinor: {
                $sum: {
                  $cond: [
                    { $eq: ['$type', 'expense'] },
                    { $toDecimal: { $toLong: '$amountMinor' } },
                    { $toDecimal: 0 },
                  ],
                },
              },
              transactionCount: { $sum: 1 },
            },
          },
        ],
        categoryExpenses: [
          { $match: { date: { $gte: monthStart, $lt: nextMonthStart }, type: 'expense' } },
          {
            $group: {
              _id: '$category',
              amountMinor: { $sum: { $toDecimal: { $toLong: '$amountMinor' } } },
              transactionCount: { $sum: 1 },
            },
          },
          { $sort: { amountMinor: -1, _id: 1 } },
        ],
        recentTransactions: [
          { $sort: { date: -1, createdAt: -1, _id: -1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 1,
              type: 1,
              amountMinor: 1,
              category: 1,
              date: 1,
              description: 1,
            },
          },
        ],
      },
    },
  ]);

  const monthlyTotals = result.monthlyTotals[0] || {
    incomeMinor: 0,
    expenseMinor: 0,
    transactionCount: 0,
  };
  const incomeMinor = decimalToIntegerString(monthlyTotals.incomeMinor);
  const expenseMinor = decimalToIntegerString(monthlyTotals.expenseMinor);

  return response.status(200).json({
    month,
    totals: {
      incomeMinor,
      expenseMinor,
      netMinor: (BigInt(incomeMinor) - BigInt(expenseMinor)).toString(),
      transactionCount: monthlyTotals.transactionCount,
    },
    categoryExpenses: result.categoryExpenses.map((category) => ({
      category: category._id,
      amountMinor: decimalToIntegerString(category.amountMinor),
      transactionCount: category.transactionCount,
    })),
    recentTransactions: result.recentTransactions.map(serializeRecentTransaction),
  });
}
