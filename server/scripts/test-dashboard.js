import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import Transaction from '../src/models/Transaction.js';
import User from '../src/models/User.js';

const apiBaseUrl = (process.env.FINTRACK_API_URL || 'http://127.0.0.1:5000/api').replace(/\/$/, '');
const password = 'FinTrack-Dashboard-Test-2026!';
const runId = `${Date.now()}-${randomBytes(5).toString('hex')}`;
const userIds = [];
const checks = [];
const today = new Date();
const month = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}`;
const monthStart = `${month}-01`;
const monthEndDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0));
const monthEnd = monthEndDate.toISOString().slice(0, 10);
const previousMonthEnd = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0)).toISOString().slice(0, 10);
const futureMonthDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 2, 1));
const futureMonth = `${futureMonthDate.getUTCFullYear()}-${String(futureMonthDate.getUTCMonth() + 1).padStart(2, '0')}`;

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
  return { response, payload: await response.json() };
}

async function register(suffix) {
  const { response, payload } = await request('POST', '/auth/register', {
    body: {
      name: `Dashboard Test ${suffix}`,
      email: `fintrack.dashboard.${suffix}.${runId}@example.com`,
      password,
    },
  });
  assert.equal(response.status, 201, `register ${suffix} should succeed`);
  userIds.push(payload.user.id);
  return payload;
}

function dashboardPath(monthValue) {
  return `/dashboard/summary?month=${encodeURIComponent(monthValue)}`;
}

try {
  assert.ok(process.env.MONGODB_URI, 'MONGODB_URI must be configured');
  await mongoose.connect(process.env.MONGODB_URI);

  const primary = await register('primary');
  const secondary = await register('secondary');

  const activeProfile = await request('GET', '/auth/me', { token: primary.token });
  check(
    'Active token returns its profile without password data',
    activeProfile.response.status === 200
      && activeProfile.payload.user.id === primary.user.id
      && !Object.hasOwn(activeProfile.payload.user, 'passwordHash'),
  );

  let result = await request('GET', dashboardPath(month));
  check('Dashboard summary requires authentication', result.response.status === 401);

  result = await request('GET', `${dashboardPath(month)}&userId=000000000000000000000001`, { token: primary.token });
  check('Reject client-supplied user identity', result.response.status === 400);

  result = await request('GET', dashboardPath('2026-13'), { token: primary.token });
  check('Reject invalid calendar month', result.response.status === 400);

  const transactions = [
    { type: 'income', amountMinor: 100000, category: 'Salary', date: monthStart, description: 'Month start income' },
    { type: 'income', amountMinor: Number.MAX_SAFE_INTEGER, category: 'Freelance', date: monthStart, description: 'Large integer income' },
    { type: 'expense', amountMinor: 1200, category: 'Food & Dining', date: today.toISOString().slice(0, 10), description: 'Food expense' },
    { type: 'expense', amountMinor: 3400, category: 'Transportation', date: monthEnd, description: 'Month end expense' },
    { type: 'income', amountMinor: 99000, category: 'Freelance', date: previousMonthEnd, description: 'Previous month income' },
  ];

  for (const transaction of transactions) {
    const created = await request('POST', '/transactions', { token: primary.token, body: transaction });
    assert.equal(created.response.status, 201, `create ${transaction.description} should succeed`);
  }

  result = await request('GET', dashboardPath(month), { token: primary.token });
  check(
    'Monthly totals preserve large integer precision and calendar-month boundaries',
    result.response.status === 200
      && result.payload.month === month
      && result.payload.totals.incomeMinor === '9007199254840991'
      && result.payload.totals.expenseMinor === '4600'
      && result.payload.totals.netMinor === '9007199254836391'
      && result.payload.totals.transactionCount === 4,
  );
  check(
    'Category expense totals are grouped and sorted',
    result.payload.categoryExpenses.length === 2
      && result.payload.categoryExpenses[0].category === 'Transportation'
      && result.payload.categoryExpenses[0].amountMinor === '3400'
      && result.payload.categoryExpenses[1].amountMinor === '1200',
  );
  check(
    'Recent transactions include the previous month and omit owner IDs',
    result.payload.recentTransactions.length === 5
      && result.payload.recentTransactions.some((transaction) => transaction.description === 'Previous month income')
      && result.payload.recentTransactions.every((transaction) => !Object.hasOwn(transaction, 'userId')),
  );

  const persistedCount = await Transaction.countDocuments({ userId: primary.user.id });
  check('Dashboard source transactions persisted in MongoDB', persistedCount === 5);

  result = await request('GET', '/dashboard/summary', { token: primary.token });
  check('Month defaults to the current UTC month', result.response.status === 200 && result.payload.month === month);

  result = await request('GET', dashboardPath(futureMonth), { token: primary.token });
  check(
    'Empty month returns zero totals and no category expense rows',
    result.response.status === 200
      && result.payload.totals.incomeMinor === '0'
      && result.payload.totals.expenseMinor === '0'
      && result.payload.totals.netMinor === '0'
      && result.payload.totals.transactionCount === 0
      && result.payload.categoryExpenses.length === 0,
  );

  const secondaryTransaction = await request('POST', '/transactions', {
    token: secondary.token,
    body: { type: 'income', amountMinor: 777700, category: 'Salary', date: monthStart, description: 'Other user income' },
  });
  assert.equal(secondaryTransaction.response.status, 201);

  const otherUserSummary = await request('GET', dashboardPath(month), { token: secondary.token });
  const primarySummary = await request('GET', dashboardPath(month), { token: primary.token });
  check(
    'Dashboard summary is isolated by authenticated user',
    otherUserSummary.payload.totals.incomeMinor === '777700'
      && otherUserSummary.payload.totals.expenseMinor === '0'
      && primarySummary.payload.totals.incomeMinor === '9007199254840991'
      && !primarySummary.payload.recentTransactions.some((transaction) => transaction.description === 'Other user income'),
  );

  await User.deleteOne({ _id: primary.user.id });
  const deletedUserDashboard = await request('GET', dashboardPath(month), { token: primary.token });
  check(
    'Reject dashboard access when the token owner no longer exists',
    deletedUserDashboard.response.status === 401
      && deletedUserDashboard.payload.error?.code === 'AUTH_USER_NOT_FOUND',
  );

  const deletedUserProfile = await request('GET', '/auth/me', { token: primary.token });
  check(
    'Reject profile access when the token owner no longer exists',
    deletedUserProfile.response.status === 401
      && deletedUserProfile.payload.error?.code === 'AUTH_USER_NOT_FOUND',
  );

  const deletedUserTransactions = await request('GET', '/transactions', { token: primary.token });
  check(
    'Reject transaction access when the token owner no longer exists',
    deletedUserTransactions.response.status === 401
      && deletedUserTransactions.payload.error?.code === 'AUTH_USER_NOT_FOUND',
  );

  console.log(`Dashboard integration checks passed: ${checks.length}/${checks.length}.`);
} catch (error) {
  console.error(`Dashboard integration check failed after ${checks.length} passing checks:`, error.message);
  process.exitCode = 1;
} finally {
  if (userIds.length > 0 && mongoose.connection.readyState === 1) {
    await Transaction.deleteMany({ userId: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
  }
  await mongoose.disconnect();
}
