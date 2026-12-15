import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import Transaction from '../src/models/Transaction.js';
import User from '../src/models/User.js';

const apiBaseUrl = (process.env.FINTRACK_API_URL || 'http://127.0.0.1:5000/api').replace(/\/$/, '');
const password = 'FinTrack-Reports-Test-2026!';
const runId = `${Date.now()}-${randomBytes(5).toString('hex')}`;
const userIds = [];
const checks = [];
const today = new Date();
const year = today.getUTCFullYear();
const monthNumber = today.getUTCMonth();
const month = `${year}-${String(monthNumber + 1).padStart(2, '0')}`;
const monthStart = `${month}-01`;
const monthEnd = new Date(Date.UTC(year, monthNumber + 1, 0)).toISOString().slice(0, 10);
const monthMiddle = new Date(Date.UTC(year, monthNumber, 15)).toISOString().slice(0, 10);
const previousMonthEnd = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
const nextMonthStart = new Date(Date.UTC(year, monthNumber + 1, 1)).toISOString().slice(0, 10);
const exactSafeInteger = Number.MAX_SAFE_INTEGER;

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
      name: `Reports Test ${suffix}`,
      email: `fintrack.reports.${suffix}.${runId}@example.com`,
      password,
    },
  });
  assert.equal(response.status, 201, `register ${suffix} should succeed`);
  userIds.push(payload.user.id);
  return payload;
}

async function addTransaction(token, type, amountMinor, category, date) {
  const result = await request('POST', '/transactions', {
    token,
    body: { type, amountMinor, category, date, description: 'Synthetic report fixture' },
  });
  assert.equal(result.response.status, 201, 'report fixture transaction should be created');
}

function rangePath(fromDate, toDate) {
  return `/reports/summary?fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}`;
}

try {
  assert.ok(process.env.MONGODB_URI, 'MONGODB_URI must be configured');
  await mongoose.connect(process.env.MONGODB_URI);

  const primary = await register('primary');
  const secondary = await register('secondary');

  let result = await request('GET', rangePath(monthStart, monthEnd));
  check('Report summary requires authentication', result.response.status === 401);

  result = await request('GET', '/reports/summary', { token: primary.token });
  check('Default report range is the current UTC month through today', result.response.status === 200
    && result.payload.period.fromDate === monthStart
    && result.payload.period.toDate === today.toISOString().slice(0, 10));

  result = await request('GET', `/reports/summary?fromDate=${monthStart}`, { token: primary.token });
  check('Require both date bounds when filtering', result.response.status === 400);

  result = await request('GET', rangePath('2026-02-30', '2026-03-01'), { token: primary.token });
  check('Reject malformed calendar dates', result.response.status === 400);

  result = await request('GET', rangePath('2026-03-10', '2026-03-01'), { token: primary.token });
  check('Reject reversed report date ranges', result.response.status === 400);

  result = await request('GET', rangePath('2000-01-01', '2026-01-01'), { token: primary.token });
  check('Reject report ranges longer than ten years', result.response.status === 400);

  result = await request('GET', `${rangePath(monthStart, monthEnd)}&userId=000000000000000000000001`, { token: primary.token });
  check('Reject client-supplied report ownership', result.response.status === 400);

  await addTransaction(primary.token, 'income', exactSafeInteger, 'Salary', monthStart);
  await addTransaction(primary.token, 'expense', exactSafeInteger, 'Food & Dining', monthStart);
  await addTransaction(primary.token, 'expense', 1250, 'Food & Dining', monthStart);
  await addTransaction(primary.token, 'expense', 3400, 'Transportation', monthEnd);
  await addTransaction(primary.token, 'expense', 91000, 'Food & Dining', previousMonthEnd);
  await addTransaction(primary.token, 'income', 88000, 'Freelance', nextMonthStart);
  await addTransaction(secondary.token, 'income', 450000, 'Salary', monthStart);

  result = await request('GET', rangePath(monthStart, monthEnd), { token: primary.token });
  const food = result.payload.categoryExpenses.find((category) => category.category === 'Food & Dining');
  const transport = result.payload.categoryExpenses.find((category) => category.category === 'Transportation');
  check('Aggregate precise income, expense, net, count, and category values', result.response.status === 200
    && result.payload.totals.incomeMinor === '9007199254740991'
    && result.payload.totals.expenseMinor === '9007199254745641'
    && result.payload.totals.netMinor === '-4650'
    && result.payload.totals.transactionCount === 4
    && food?.amountMinor === '9007199254742241'
    && food?.transactionCount === 2
    && transport?.amountMinor === '3400');

  check('Single-month report groups the trend by UTC day', result.payload.trend.granularity === 'day'
    && result.payload.trend.periods.some((item) => item.period === monthStart)
    && result.payload.trend.periods.some((item) => item.period === monthEnd)
    && result.payload.trend.periods.some((item) => item.period === monthMiddle
      && item.incomeMinor === '0' && item.expenseMinor === '0'));

  result = await request('GET', rangePath(previousMonthEnd, monthEnd), { token: primary.token });
  check('Multi-month report groups the trend by UTC month', result.response.status === 200
    && result.payload.trend.granularity === 'month'
    && result.payload.trend.periods.length === 2
    && result.payload.trend.periods[0].period === previousMonthEnd.slice(0, 7)
    && result.payload.trend.periods[1].period === month);

  result = await request('GET', rangePath(previousMonthEnd, previousMonthEnd), { token: primary.token });
  check('Inclusive single-day report filters exact dates', result.response.status === 200
    && result.payload.totals.expenseMinor === '91000'
    && result.payload.totals.transactionCount === 1);

  result = await request('GET', rangePath('2099-01-01', '2099-01-31'), { token: primary.token });
  check('Empty report ranges return zero totals and empty details', result.response.status === 200
    && result.payload.totals.incomeMinor === '0'
    && result.payload.totals.expenseMinor === '0'
    && result.payload.totals.netMinor === '0'
    && result.payload.totals.transactionCount === 0
    && result.payload.categoryExpenses.length === 0
    && result.payload.trend.periods.length === 0);

  result = await request('GET', rangePath(monthStart, monthEnd), { token: secondary.token });
  check('Report data is isolated to the authenticated user', result.payload.totals.incomeMinor === '450000'
    && result.payload.totals.expenseMinor === '0'
    && result.payload.categoryExpenses.length === 0);

  const persistedCount = await Transaction.countDocuments({ userId: primary.user.id });
  check('Report source transactions persist in MongoDB', persistedCount === 6);

  console.log(`Report integration checks passed: ${checks.length}/${checks.length}.`);
} catch (error) {
  console.error(`Report integration check failed after ${checks.length} passing checks:`, error.message);
  process.exitCode = 1;
} finally {
  if (userIds.length > 0 && mongoose.connection.readyState === 1) {
    await Transaction.deleteMany({ userId: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
  }
  await mongoose.disconnect();
}
