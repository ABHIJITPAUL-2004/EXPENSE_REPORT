import { useEffect, useState } from 'react';
import { expenseCategories } from '../constants/categories.js';
import { createBudget, deleteBudget, listBudgets, updateBudget } from '../services/authApi.js';
import {
  formatMinorUnits,
  formatPercentage,
  minorUnitsToInputString,
  parseMinorUnits,
  percentOf,
} from '../utils/money.js';

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function monthLabel(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function blankForm() {
  return { category: expenseCategories[0], amount: '' };
}

export default function BudgetPage({ token, user, onSignOut, onNavigate }) {
  const [month, setMonth] = useState(currentMonth);
  const [budgets, setBudgets] = useState([]);
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [notice, setNotice] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setListError('');

    listBudgets(token, month)
      .then(({ budgets: result }) => {
        if (isCurrent) setBudgets(result);
      })
      .catch((requestError) => {
        if (isCurrent) setListError(requestError.message);
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => { isCurrent = false; };
  }, [token, month, retryKey]);

  function handleMonthChange(value) {
    const selectedMonth = value || currentMonth();
    if (selectedMonth < currentMonth()) {
      setError('Choose the current month or a future month.');
      return;
    }
    setMonth(selectedMonth);
    setEditingId(null);
    setForm(blankForm());
    setError('');
    setNotice('');
  }

  function startEditing(budget) {
    setEditingId(budget.id);
    setForm({ category: budget.category, amount: minorUnitsToInputString(budget.amountMinor) });
    setError('');
    setNotice('');
  }

  function cancelEditing() {
    setEditingId(null);
    setForm(blankForm());
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsSaving(true);

    try {
      const amountMinor = parseMinorUnits(form.amount);
      if (editingId) {
        await updateBudget(token, editingId, { amountMinor });
        setNotice('Budget updated.');
      } else {
        await createBudget(token, { month, category: form.category, amountMinor });
        setNotice('Budget created.');
      }
      setEditingId(null);
      setForm(blankForm());
      setRetryKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(budget) {
    if (!window.confirm(`Delete the ${budget.category} budget for ${monthLabel(month)}?`)) return;
    setError('');
    setNotice('');
    try {
      await deleteBudget(token, budget.id);
      if (editingId === budget.id) cancelEditing();
      setNotice('Budget deleted.');
      setRetryKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <main className="page-shell budget-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="FinTrack home">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span>FinTrack</span>
        </a>
        <nav className="app-navigation" aria-label="Main navigation">
          <button className="nav-button" type="button" onClick={() => onNavigate('dashboard')}>Dashboard</button>
          <button className="nav-button" type="button" onClick={() => onNavigate('transactions')}>Transactions</button>
          <button className="nav-button nav-button--active" type="button" aria-current="page">Budgets</button>
          <button className="nav-button" type="button" onClick={() => onNavigate('reports')}>Reports</button>
        </nav>
        <div className="topbar-account">
          <span className="account-name">{user.name}</span>
          <button className="button button--quiet" type="button" onClick={onSignOut}>Sign out</button>
        </div>
      </header>

      <section className="budget-heading" aria-labelledby="budget-title">
        <div>
          <p className="eyebrow">PLAN YOUR SPENDING</p>
          <h1 id="budget-title">Budgets</h1>
          <p className="intro">Set monthly category limits and track them against recorded expenses.</p>
        </div>
        <label className="month-picker">
          <span>Budget month</span>
          <input
            aria-label="Budget month"
            type="month"
            value={month}
            min={currentMonth()}
            onChange={(event) => handleMonthChange(event.target.value)}
          />
          <small>Choose the current month or plan ahead for a future month.</small>
        </label>
      </section>

      {error && <p className="form-error budget-message" role="alert">{error}</p>}
      {notice && <p className="form-notice budget-message" role="status">{notice}</p>}
      {listError && (
        <div className="dashboard-error" role="alert">
          <p>{listError}</p>
          <button className="button button--quiet" type="button" onClick={() => setRetryKey((key) => key + 1)}>Try again</button>
        </div>
      )}

      <div className="budget-layout">
        <section className="budget-form-card" aria-labelledby="budget-form-title">
          <p className="eyebrow">MONTHLY SPENDING LIMIT</p>
          <h2 id="budget-form-title">{editingId ? 'Update budget' : 'Create a budget'}</h2>
          <p className="budget-form-month">For {monthLabel(month)}</p>
          <form className="budget-form" onSubmit={handleSubmit}>
            {editingId ? (
              <label className="form-field">
                <span>Category</span>
                <input value={form.category} readOnly />
              </label>
            ) : (
              <label className="form-field">
                <span>Expense category</span>
                <select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}>
                  {expenseCategories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
            )}
            <label className="form-field">
              <span>Monthly limit</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={form.amount}
                onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                aria-describedby="budget-amount-help"
              />
              <small id="budget-amount-help">Use up to two decimal places.</small>
            </label>
            <div className="budget-form-actions">
              {editingId && <button className="button button--quiet" type="button" onClick={cancelEditing}>Cancel</button>}
              <button className="button button--primary" type="submit" disabled={isSaving}>
                {isSaving ? 'Saving…' : editingId ? 'Save changes' : 'Create budget'}
              </button>
            </div>
          </form>
        </section>

        <section className="budget-list-section" aria-labelledby="budget-list-title">
          <div className="section-heading budget-list-heading">
            <div>
              <p className="eyebrow">CATEGORY LIMITS</p>
              <h2 id="budget-list-title">{monthLabel(month)} budgets</h2>
            </div>
            {!isLoading && <span className="budget-count">{budgets.length} {budgets.length === 1 ? 'category' : 'categories'}</span>}
          </div>
          {isLoading ? (
            <p className="dashboard-loading" role="status">Loading your budgets…</p>
          ) : listError ? null : budgets.length === 0 ? (
            <p className="empty-state budget-empty">No budgets for this month yet. Create a category limit to start tracking your spending.</p>
          ) : (
            <ul className="budget-list">
              {budgets.map((budget) => {
                const amount = BigInt(budget.amountMinor);
                const remaining = BigInt(budget.remainingMinor);
                const percent = percentOf(budget.spentMinor, budget.amountMinor);
                const isOverBudget = remaining < 0n;

                return (
                  <li className="budget-card" key={budget.id}>
                    <div className="budget-card-heading">
                      <div>
                        <h3>{budget.category}</h3>
                        <p>{formatMinorUnits(budget.spentMinor)} spent of {formatMinorUnits(budget.amountMinor)}</p>
                      </div>
                      <span className={`budget-status ${isOverBudget ? 'budget-status--over' : ''}`}>
                        {isOverBudget ? `Over by ${formatMinorUnits((-remaining).toString())}` : `${formatMinorUnits(budget.remainingMinor)} left`}
                      </span>
                    </div>
                    <div
                      className="budget-progress"
                      role="progressbar"
                      aria-label={`${budget.category} budget usage`}
                      aria-valuemin="0"
                      aria-valuemax="100"
                      aria-valuenow={percent}
                      aria-valuetext={`${formatPercentage(budget.spentMinor, budget.amountMinor)} percent used`}
                    >
                      <span className={isOverBudget ? 'budget-progress-fill budget-progress-fill--over' : 'budget-progress-fill'} style={{ width: `${percent}%` }} />
                    </div>
                    <div className="budget-card-meta">
                      <span>{formatPercentage(budget.spentMinor, budget.amountMinor)}% used</span>
                      <span>Limit {formatMinorUnits(amount.toString())}</span>
                    </div>
                    <div className="budget-card-actions">
                      <button className="text-button" type="button" onClick={() => startEditing(budget)}>Edit limit</button>
                      <button className="text-button text-button--danger" type="button" onClick={() => handleDelete(budget)}>Delete</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <footer className="footer">FinTrack <span aria-hidden="true">·</span> Budgets</footer>
    </main>
  );
}
