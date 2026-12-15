const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000/api';

export class AuthApiError extends Error {
  constructor(message, code, details) {
    super(message);
    this.name = 'AuthApiError';
    this.code = code;
    this.details = details;
  }
}

async function request(path, { token, body, method } = {}) {
  let response;

  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch {
    throw new AuthApiError('Cannot reach the FinTrack API. Make sure the server is running.', 'API_UNAVAILABLE');
  }

  if (response.status === 204) return null;

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new AuthApiError('The FinTrack API returned an unreadable response.', 'INVALID_RESPONSE');
  }

  if (!response.ok) {
    const apiError = payload.error || {};
    const detailMessage = apiError.details?.[0]?.message;
    throw new AuthApiError(detailMessage || apiError.message || 'The request could not be completed.', apiError.code, apiError.details);
  }

  return payload;
}

export function registerAccount(values) {
  return request('/auth/register', { body: values });
}

export function loginAccount(values) {
  return request('/auth/login', { body: values });
}

export function getCurrentUser(token) {
  return request('/auth/me', { token });
}

export function listTransactions(token, filters = {}) {
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== undefined && value !== ''),
  );
  const suffix = query.size ? `?${query.toString()}` : '';
  return request(`/transactions${suffix}`, { token });
}

export function createTransaction(token, values) {
  return request('/transactions', { token, body: values });
}

export function updateTransaction(token, transactionId, values) {
  return request(`/transactions/${encodeURIComponent(transactionId)}`, { token, body: values, method: 'PATCH' });
}

export function deleteTransaction(token, transactionId) {
  return request(`/transactions/${encodeURIComponent(transactionId)}`, { token, method: 'DELETE' });
}

export function getDashboardSummary(token, month) {
  const query = new URLSearchParams({ month });
  return request(`/dashboard/summary?${query.toString()}`, { token });
}

export function listBudgets(token, month) {
  const query = new URLSearchParams({ month });
  return request(`/budgets?${query.toString()}`, { token });
}

export function createBudget(token, values) {
  return request('/budgets', { token, body: values });
}

export function updateBudget(token, budgetId, values) {
  return request(`/budgets/${encodeURIComponent(budgetId)}`, { token, body: values, method: 'PATCH' });
}

export function deleteBudget(token, budgetId) {
  return request(`/budgets/${encodeURIComponent(budgetId)}`, { token, method: 'DELETE' });
}

export function getReportSummary(token, fromDate, toDate) {
  const query = new URLSearchParams({ fromDate, toDate });
  return request(`/reports/summary?${query.toString()}`, { token });
}
