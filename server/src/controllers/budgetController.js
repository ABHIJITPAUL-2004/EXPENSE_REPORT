import mongoose from 'mongoose';
import Budget from '../models/Budget.js';
import Transaction from '../models/Transaction.js';
import { HttpError } from '../utils/httpError.js';
import { decimalToIntegerString } from '../utils/minorUnits.js';

function monthBounds(month) {
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const next = new Date(start);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { start, next };
}

function serializeBudget(budget, spentMinor = '0') {
  const amountMinor = BigInt(budget.amountMinor);
  const spent = BigInt(spentMinor);

  return {
    id: budget._id.toString(),
    month: budget.month,
    category: budget.category,
    amountMinor: amountMinor.toString(),
    spentMinor: spent.toString(),
    remainingMinor: (amountMinor - spent).toString(),
    createdAt: budget.createdAt,
    updatedAt: budget.updatedAt,
  };
}

async function listBudgetSummaries(userId, month) {
  const budgets = await Budget.find({ userId, month }).sort({ category: 1 }).lean();
  if (budgets.length === 0) return [];

  const { start, next } = monthBounds(month);
  const spentRows = await Transaction.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        type: 'expense',
        date: { $gte: start, $lt: next },
        category: { $in: budgets.map((budget) => budget.category) },
      },
    },
    {
      $group: {
        _id: '$category',
        spentMinor: { $sum: { $toDecimal: { $toLong: '$amountMinor' } } },
      },
    },
  ]);
  const spentByCategory = new Map(
    spentRows.map((row) => [row._id, decimalToIntegerString(row.spentMinor)]),
  );

  return budgets.map((budget) => serializeBudget(budget, spentByCategory.get(budget.category) || '0'));
}

function validateBudgetId(id) {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    throw new HttpError(404, 'BUDGET_NOT_FOUND', 'Budget not found.');
  }
}

export async function listBudgets(request, response) {
  const month = request.validatedQuery.month || new Date().toISOString().slice(0, 7);
  const budgets = await listBudgetSummaries(request.auth.userId, month);
  return response.status(200).json({ month, budgets });
}

export async function createBudget(request, response) {
  const { month, category, amountMinor } = request.validatedBody;
  await Budget.init();

  let budget;
  try {
    budget = await Budget.create({
      month,
      category,
      amountMinor,
      userId: request.auth.userId,
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new HttpError(409, 'BUDGET_EXISTS', 'A budget already exists for this category and month.');
    }
    throw error;
  }

  const summaries = await listBudgetSummaries(request.auth.userId, month);
  const summary = summaries.find((item) => item.id === budget._id.toString());
  return response.status(201).json({ budget: summary || serializeBudget(budget) });
}

export async function updateBudget(request, response) {
  validateBudgetId(request.params.budgetId);
  const budget = await Budget.findOneAndUpdate(
    { _id: request.params.budgetId, userId: request.auth.userId },
    { $set: request.validatedBody },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!budget) throw new HttpError(404, 'BUDGET_NOT_FOUND', 'Budget not found.');
  const summaries = await listBudgetSummaries(request.auth.userId, budget.month);
  const summary = summaries.find((item) => item.id === budget._id.toString());
  return response.status(200).json({ budget: summary || serializeBudget(budget) });
}

export async function deleteBudget(request, response) {
  validateBudgetId(request.params.budgetId);
  const budget = await Budget.findOneAndDelete({
    _id: request.params.budgetId,
    userId: request.auth.userId,
  });

  if (!budget) throw new HttpError(404, 'BUDGET_NOT_FOUND', 'Budget not found.');
  return response.status(204).end();
}
