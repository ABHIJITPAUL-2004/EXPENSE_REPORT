import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import Transaction from '../src/models/Transaction.js';
import User from '../src/models/User.js';

const apiBaseUrl = (process.env.FINTRACK_API_URL || 'http://127.0.0.1:5000/api').replace(/\/$/, '');
const password = 'FinTrack-Transaction-Test-2026!';
const runId = `${Date.now()}-${randomBytes(5).toString('hex')}`;
const userIds = [];
const checks = [];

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
  const payload = response.status === 204 ? null : await response.json();
  return { response, payload };
}

async function register(suffix) {
  const { response, payload } = await request('POST', '/auth/register', {
    body: {
      name: `Transaction Test ${suffix}`,
      email: `fintrack.transaction.${suffix}.${runId}@example.com`,
      password,
    },
  });
  assert.equal(response.status, 201, `register ${suffix} should succeed`);
  userIds.push(payload.user.id);
  return payload;
}

function utcDate(date) {
  return date.toISOString().slice(0, 10);
}

const today = utcDate(new Date());
const yesterday = utcDate(new Date(Date.now() - 86400000));

try {
  assert.ok(process.env.MONGODB_URI, 'MONGODB_URI must be configured');
  await mongoose.connect(process.env.MONGODB_URI);

  const primary = await register('primary');
  const secondary = await register('secondary');

  let result = await request('GET', '/transactions');
  check('Listing requires authentication', result.response.status === 401);

  result = await request('POST', '/transactions', {
    token: primary.token,
    body: { type: 'income', amountMinor: 125000, category: 'Salary', date: today, description: 'Monthly pay' },
  });
  check('Create income', result.response.status === 201 && result.payload.transaction.type === 'income');
  const incomeId = result.payload.transaction.id;

  result = await request('POST', '/transactions', {
    token: primary.token,
    body: { type: 'income', amountMinor: 5000, category: 'Food & Dining', date: today },
  });
  check('Reject expense category for income', result.response.status === 400);

  result = await request('POST', '/transactions', {
    token: primary.token,
    body: { type: 'expense', amountMinor: 2599, category: 'Food & Dining', date: yesterday, description: 'Lunch' },
  });
  check('Create expense', result.response.status === 201 && result.payload.transaction.type === 'expense');
  const expenseId = result.payload.transaction.id;

  result = await request('POST', '/transactions', {
    token: primary.token,
    body: { type: 'expense', amountMinor: 5000, category: 'Investment', date: today },
  });
  check('Reject income source for expense', result.response.status === 400);

  result = await request('POST', '/transactions', {
    token: primary.token,
    body: { type: 'expense', amountMinor: 12.5, category: 'Food & Dining', date: today },
  });
  check('Reject fractional minor units', result.response.status === 400);

  result = await request('POST', '/transactions', {
    token: primary.token,
    body: { type: 'expense', amountMinor: 100, category: 'Food & Dining', date: today, userId: secondary.user.id },
  });
  check('Reject client-supplied user ID', result.response.status === 400);

  result = await request('POST', '/transactions', {
    token: primary.token,
    body: { type: 'expense', amountMinor: 100, category: 'Not a category', date: today },
  });
  check('Reject invalid category', result.response.status === 400);

  result = await request('GET', '/transactions', { token: primary.token });
  check('List both persisted transactions', result.response.status === 200 && result.payload.transactions.length === 2);

  result = await request('GET', '/transactions?type=income', { token: primary.token });
  check('Filter by type', result.response.status === 200 && result.payload.transactions.length === 1 && result.payload.transactions[0].id === incomeId);

  result = await request('GET', '/transactions?category=Salary', { token: primary.token });
  check('Filter by category', result.response.status === 200 && result.payload.transactions.length === 1 && result.payload.transactions[0].id === incomeId);

  result = await request('GET', `/transactions?fromDate=${today}&toDate=${today}`, { token: primary.token });
  check('Filter by inclusive date range', result.response.status === 200 && result.payload.transactions.length === 1 && result.payload.transactions[0].id === incomeId);

  result = await request('GET', `/transactions?fromDate=${today}&toDate=${yesterday}`, { token: primary.token });
  check('Reject reversed date range', result.response.status === 400);

  result = await request('GET', '/transactions?userId=000000000000000000000001', { token: primary.token });
  check('Reject identity filter supplied by client', result.response.status === 400);

  result = await request('GET', '/transactions', { token: secondary.token });
  check('Second user cannot list first user records', result.response.status === 200 && result.payload.transactions.length === 0);

  result = await request('PATCH', `/transactions/${incomeId}`, {
    token: secondary.token,
    body: { amountMinor: 130000 },
  });
  check('Cross-user update is hidden as not found', result.response.status === 404);

  result = await request('DELETE', `/transactions/${expenseId}`, { token: secondary.token });
  check('Cross-user delete is hidden as not found', result.response.status === 404);

  result = await request('PATCH', `/transactions/${incomeId}`, {
    token: primary.token,
    body: { amountMinor: 130000, description: 'Updated monthly pay' },
  });
  check('Update owned transaction', result.response.status === 200 && result.payload.transaction.amountMinor === 130000);

  result = await request('PATCH', `/transactions/${incomeId}`, {
    token: primary.token,
    body: { category: 'Food & Dining' },
  });
  check('Reject incompatible category on partial update', result.response.status === 400);

  result = await request('PATCH', `/transactions/${incomeId}`, {
    token: primary.token,
    body: { type: 'expense' },
  });
  check('Reject incompatible type on partial update', result.response.status === 400);

  result = await request('PATCH', `/transactions/${incomeId}`, {
    token: primary.token,
    body: { category: 'Investment' },
  });
  check('Allow an income source category', result.response.status === 200 && result.payload.transaction.category === 'Investment');

  result = await request('PATCH', `/transactions/${incomeId}`, {
    token: primary.token,
    body: { amountMinor: 0 },
  });
  check('Reject invalid update amount', result.response.status === 400);

  const storedIncome = await Transaction.findOne({ _id: incomeId, userId: primary.user.id }).lean();
  check('Updated transaction persisted in MongoDB', storedIncome?.amountMinor === 130000 && storedIncome?.description === 'Updated monthly pay');

  result = await request('DELETE', `/transactions/${expenseId}`, { token: primary.token });
  check('Delete owned transaction', result.response.status === 204);

  result = await request('GET', '/transactions', { token: primary.token });
  check('Deleted transaction is absent from persisted list', result.response.status === 200 && result.payload.transactions.length === 1 && result.payload.transactions[0].id === incomeId);

  result = await request('PATCH', '/transactions/not-an-object-id', {
    token: primary.token,
    body: { amountMinor: 130000 },
  });
  check('Reject malformed transaction ID without exposing records', result.response.status === 404);

  console.log(`Transaction integration checks passed: ${checks.length}/${checks.length}.`);
} catch (error) {
  console.error(`Transaction integration check failed after ${checks.length} passing checks:`, error.message);
  process.exitCode = 1;
} finally {
  if (userIds.length > 0 && mongoose.connection.readyState === 1) {
    await Transaction.deleteMany({ userId: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
  }
  await mongoose.disconnect();
}
