import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import Budget from '../src/models/Budget.js';
import Transaction from '../src/models/Transaction.js';
import User from '../src/models/User.js';

const apiBaseUrl = (process.env.FINTRACK_API_URL || 'http://127.0.0.1:5000/api').replace(/\/$/, '');
const password = 'FinTrack-Budget-Test-2026!';
const runId = `${Date.now()}-${randomBytes(5).toString('hex')}`;
const userIds = [];
const checks = [];
const today = new Date();
const year = today.getUTCFullYear();
const monthNumber = today.getUTCMonth();
const month = `${year}-${String(monthNumber + 1).padStart(2, '0')}`;
const previousMonth = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 7);
const nextMonth = new Date(Date.UTC(year, monthNumber + 1, 1)).toISOString().slice(0, 7);
const monthStart = `${month}-01`;
const monthEnd = new Date(Date.UTC(year, monthNumber + 1, 0)).toISOString().slice(0, 10);
const previousMonthEnd = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
const nextMonthStart = new Date(Date.UTC(year, monthNumber + 1, 1)).toISOString().slice(0, 10);

function check(name, condition) {
  assert.ok(condition, name);
  checks.push(name);
  console.log(`PASS ${name}`);
}

async function request(method, path, { token, body } = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  return { response, payload: response.status === 204 ? null : await response.json() };
}

async function register(suffix) {
  const { response, payload } = await request('POST', '/auth/register', {
    body: {
      name: `Budget Test ${suffix}`,
      email: `fintrack.budget.${suffix}.${runId}@example.com`,
      password,
    },
  });
  assert.equal(response.status, 201, `register ${suffix} should succeed`);
  userIds.push(payload.user.id);
  return payload;
}

function budgetPath(monthValue = month) {
  return `/budgets?month=${encodeURIComponent(monthValue)}`;
}

async function createExpense(token, amountMinor, date, type = 'expense', category = 'Food & Dining') {
  const result = await request('POST', '/transactions', {
    token,
    body: { type, amountMinor, category, date, description: 'Synthetic budget fixture' },
  });
  assert.equal(result.response.status, 201, 'fixture transaction should be created');
}

try {
  assert.ok(process.env.MONGODB_URI, 'MONGODB_URI must be configured');
  await mongoose.connect(process.env.MONGODB_URI);
  await Budget.init();

  const primary = await register('primary');
  const secondary = await register('secondary');

  let result = await request('GET', budgetPath());
  check('Budget listing requires authentication', result.response.status === 401);

  result = await request('GET', budgetPath('2026-13'), { token: primary.token });
  check('Reject invalid budget month', result.response.status === 400);

  result = await request('GET', '/budgets', { token: primary.token });
  check('Budget month defaults to the current UTC month', result.response.status === 200
    && result.payload.month === month);

  result = await request('POST', '/budgets', {
    token: primary.token,
    body: { month: previousMonth, category: 'Food & Dining', amountMinor: 12000 },
  });
  check('Reject creation of a budget for a past month', result.response.status === 400);

  const futureBudget = await request('POST', '/budgets', {
    token: primary.token,
    body: { month: nextMonth, category: 'Food & Dining', amountMinor: 1200000 },
  });
  check('Create a budget for a future month', futureBudget.response.status === 201
    && futureBudget.payload.budget.month === nextMonth);

  result = await request('GET', budgetPath(nextMonth), { token: primary.token });
  check('List budgets for a selected future month', result.response.status === 200
    && result.payload.month === nextMonth
    && result.payload.budgets.length === 1
    && result.payload.budgets[0].amountMinor === '1200000');

  result = await request('POST', '/budgets', {
    token: primary.token,
    body: { month, category: 'Food & Dining', amountMinor: 12000, userId: secondary.user.id },
  });
  check('Reject client-supplied budget ownership', result.response.status === 400);

  result = await request('POST', '/budgets', {
    token: primary.token,
    body: { month, category: 'Salary', amountMinor: 12000 },
  });
  check('Reject non-expense budget category', result.response.status === 400);

  result = await request('POST', '/budgets', {
    token: primary.token,
    body: { month, category: 'Food & Dining', amountMinor: 12.5 },
  });
  check('Reject fractional minor-unit budget amount', result.response.status === 400);

  result = await request('POST', '/budgets', {
    token: primary.token,
    body: { month, category: 'Food & Dining', amountMinor: Number.MAX_SAFE_INTEGER + 1 },
  });
  check('Reject unsafe budget amount', result.response.status === 400);

  const foodBudget = await request('POST', '/budgets', {
    token: primary.token,
    body: { month, category: 'Food & Dining', amountMinor: 12000 },
  });
  check('Create monthly category budget', foodBudget.response.status === 201
    && foodBudget.payload.budget.amountMinor === '12000'
    && foodBudget.payload.budget.spentMinor === '0');

  result = await request('POST', '/budgets', {
    token: primary.token,
    body: { month, category: 'Food & Dining', amountMinor: 9000 },
  });
  check('Reject duplicate category budget for the same user and month', result.response.status === 409
    && result.payload.error?.code === 'BUDGET_EXISTS');

  const transportBudget = await request('POST', '/budgets', {
    token: primary.token,
    body: { month, category: 'Transportation', amountMinor: 5000 },
  });
  check('Allow another category budget in the same month', transportBudget.response.status === 201);

  const healthcareBudget = await request('POST', '/budgets', {
    token: primary.token,
    body: { month, category: 'Healthcare', amountMinor: 1 },
  });
  check('Create a budget used to verify large amount precision', healthcareBudget.response.status === 201);

  const otherUserBudget = await request('POST', '/budgets', {
    token: secondary.token,
    body: { month, category: 'Food & Dining', amountMinor: 2000 },
  });
  check('Allow the same category and month for a different user', otherUserBudget.response.status === 201);

  await createExpense(primary.token, 3500, monthStart);
  await createExpense(primary.token, 1250, monthEnd);
  await createExpense(primary.token, 90000, previousMonthEnd);
  await createExpense(primary.token, 80000, nextMonthStart);
  await createExpense(primary.token, 70000, today.toISOString().slice(0, 10), 'income', 'Salary');
  await createExpense(primary.token, Number.MAX_SAFE_INTEGER, monthStart, 'expense', 'Healthcare');
  await createExpense(secondary.token, 900, monthStart);

  result = await request('GET', budgetPath(), { token: primary.token });
  const primaryFood = result.payload.budgets.find((budget) => budget.category === 'Food & Dining');
  const primaryTransport = result.payload.budgets.find((budget) => budget.category === 'Transportation');
  const primaryHealthcare = result.payload.budgets.find((budget) => budget.category === 'Healthcare');
  check('Track only owned expenses inside the selected UTC month', result.response.status === 200
    && result.payload.month === month
    && primaryFood?.spentMinor === '4750'
    && primaryFood?.remainingMinor === '7250'
    && primaryTransport?.spentMinor === '0'
    && primaryTransport?.remainingMinor === '5000'
    && primaryHealthcare?.spentMinor === '9007199254740991'
    && primaryHealthcare?.remainingMinor === '-9007199254740990');

  result = await request('GET', budgetPath(), { token: secondary.token });
  check('Budget data is isolated by authenticated user', result.payload.budgets.length === 1
    && result.payload.budgets[0].id === otherUserBudget.payload.budget.id
    && result.payload.budgets[0].spentMinor === '900');

  result = await request('GET', budgetPath('2099-01'), { token: primary.token });
  check('Month without budgets returns an empty collection', result.response.status === 200
    && result.payload.budgets.length === 0);

  result = await request('PATCH', `/budgets/${foodBudget.payload.budget.id}`, {
    token: primary.token,
    body: { amountMinor: 4000 },
  });
  check('Update a budget limit and report overspending', result.response.status === 200
    && result.payload.budget.amountMinor === '4000'
    && result.payload.budget.spentMinor === '4750'
    && result.payload.budget.remainingMinor === '-750');

  result = await request('PATCH', `/budgets/${foodBudget.payload.budget.id}`, {
    token: secondary.token,
    body: { amountMinor: 9000 },
  });
  check('Reject cross-user budget updates', result.response.status === 404);

  result = await request('PATCH', `/budgets/${foodBudget.payload.budget.id}`, {
    token: primary.token,
    body: { amountMinor: 0 },
  });
  check('Reject invalid budget updates', result.response.status === 400);

  result = await request('PATCH', '/budgets/not-an-id', {
    token: primary.token,
    body: { amountMinor: 9000 },
  });
  check('Hide malformed budget IDs as not found', result.response.status === 404);

  result = await request('DELETE', `/budgets/${foodBudget.payload.budget.id}`, { token: secondary.token });
  check('Reject cross-user budget deletion', result.response.status === 404);

  result = await request('DELETE', `/budgets/${transportBudget.payload.budget.id}`, { token: primary.token });
  check('Delete an owned budget', result.response.status === 204);

  result = await request('DELETE', `/budgets/${transportBudget.payload.budget.id}`, { token: primary.token });
  check('Return not found when deleting an absent budget', result.response.status === 404);

  result = await request('DELETE', `/budgets/${futureBudget.payload.budget.id}`, { token: primary.token });
  check('Delete an owned future-month budget', result.response.status === 204);

  const persistedBudgetCount = await Budget.countDocuments({ userId: primary.user.id });
  check('Budget changes persist in MongoDB', persistedBudgetCount === 2);

  console.log(`Budget integration checks passed: ${checks.length}/${checks.length}.`);
} catch (error) {
  console.error(`Budget integration check failed after ${checks.length} passing checks:`, error.message);
  process.exitCode = 1;
} finally {
  if (userIds.length > 0 && mongoose.connection.readyState === 1) {
    await Budget.deleteMany({ userId: { $in: userIds } });
    await Transaction.deleteMany({ userId: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
  }
  await mongoose.disconnect();
}
