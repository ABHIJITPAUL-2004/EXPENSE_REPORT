import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';

function integerString(decimalValue) {
  const value = decimalValue?.toString() ?? '0';
  const match = /^(-?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(value);
  if (!match) throw new Error('MongoDB returned an invalid financial total.');

  const sign = match[1];
  const whole = match[2] || '0';
  const fraction = match[3] || '';
  const exponent = Number(match[4] || 0);
  const digits = `${whole}${fraction}`;
  const decimalPosition = whole.length + exponent;
  const integerDigits = decimalPosition <= 0
    ? '0'
    : decimalPosition >= digits.length
      ? `${digits}${'0'.repeat(decimalPosition - digits.length)}`
      : digits.slice(0, decimalPosition);
  const remainingDigits = decimalPosition < 0
    ? `${'0'.repeat(-decimalPosition)}${digits}`
    : digits.slice(decimalPosition);

  if (/[1-9]/.test(remainingDigits)) {
    throw new Error('MongoDB returned a fractional minor-unit total.');
  }

  const normalized = integerDigits.replace(/^0+(?=\d)/, '');
  return `${sign && normalized !== '0' ? sign : ''}${normalized}`;
}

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
                    { $toDecimal: '$amountMinor' },
                    { $toDecimal: 0 },
                  ],
                },
              },
              expenseMinor: {
                $sum: {
                  $cond: [
                    { $eq: ['$type', 'expense'] },
                    { $toDecimal: '$amountMinor' },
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
              amountMinor: { $sum: { $toDecimal: '$amountMinor' } },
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
  const incomeMinor = integerString(monthlyTotals.incomeMinor);
  const expenseMinor = integerString(monthlyTotals.expenseMinor);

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
      amountMinor: integerString(category.amountMinor),
      transactionCount: category.transactionCount,
    })),
    recentTransactions: result.recentTransactions.map(serializeRecentTransaction),
  });
}
