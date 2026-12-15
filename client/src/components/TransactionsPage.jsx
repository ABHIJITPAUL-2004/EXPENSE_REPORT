import { useEffect, useState } from 'react';
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
} from '../services/authApi.js';
import { expenseCategories, incomeCategories, transactionCategories } from '../constants/categories.js';
import { formatMinorUnits, minorUnitsToInputString, parseMinorUnits } from '../utils/money.js';

function localDate() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function emptyForm() {
  return { type: 'expense', amount: '', category: 'Food & Dining', date: localDate(), description: '' };
}

function categoriesForType(type) {
  return type === 'income' ? incomeCategories : expenseCategories;
}

export default function TransactionsPage({ token, user, onSignOut, onNavigate }) {
  const [transactions, setTransactions] = useState([]);
  const [filters, setFilters] = useState({ type: '', category: '', fromDate: '', toDate: '' });
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [listError, setListError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setListError('');

    listTransactions(token, filters)
      .then(({ transactions: result }) => {
        if (isCurrent) setTransactions(result);
      })
      .catch((requestError) => {
        if (isCurrent) setListError(requestError.message);
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => { isCurrent = false; };
  }, [token, filters, reloadKey]);

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateType(type) {
    setForm((current) => {
      const categories = categoriesForType(type);
      return {
        ...current,
        type,
        category: categories.includes(current.category) ? current.category : categories[0],
      };
    });
  }

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function startEditing(transaction) {
    setEditingId(transaction.id);
    const categories = categoriesForType(transaction.type);
    setForm({
      type: transaction.type,
      amount: minorUnitsToInputString(transaction.amountMinor),
      category: categories.includes(transaction.category) ? transaction.category : categories[0],
      date: transaction.date,
      description: transaction.description,
    });
    setError('');
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEditing() {
    setEditingId(null);
    setForm(emptyForm());
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsSaving(true);

    try {
      const values = {
        type: form.type,
        amountMinor: parseMinorUnits(form.amount),
        category: form.category,
        date: form.date,
        description: form.description,
      };
      if (!values.date) throw new Error('Choose a transaction date.');

      if (editingId) {
        await updateTransaction(token, editingId, values);
        setNotice('Transaction updated.');
      } else {
        await createTransaction(token, values);
        setNotice('Transaction added.');
      }
      setEditingId(null);
      setForm(emptyForm());
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(transaction) {
    if (!window.confirm(`Delete this ${transaction.type} transaction?`)) return;
    setError('');
    setNotice('');
    try {
      await deleteTransaction(token, transaction.id);
      if (editingId === transaction.id) cancelEditing();
      setNotice('Transaction deleted.');
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <main className="page-shell transactions-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="FinTrack home">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span>FinTrack</span>
        </a>
        <nav className="app-navigation" aria-label="Main navigation">
          <button className="nav-button" type="button" onClick={() => onNavigate('dashboard')}>Dashboard</button>
          <button className="nav-button nav-button--active" type="button" aria-current="page">Transactions</button>
          <button className="nav-button" type="button" onClick={() => onNavigate('budgets')}>Budgets</button>
          <button className="nav-button" type="button" onClick={() => onNavigate('reports')}>Reports</button>
        </nav>
        <div className="topbar-account">
          <span className="account-name">{user.name}</span>
          <button className="button button--quiet" type="button" onClick={onSignOut}>Sign out</button>
        </div>
      </header>

      <section className="transactions-heading" aria-labelledby="transactions-title">
        <p className="eyebrow">YOUR MONEY, IN ONE PLACE</p>
        <h1 id="transactions-title">Transactions</h1>
        <p className="intro">Record income and expenses, then filter your history by date, category, or type.</p>
      </section>

      <section className="transaction-form-card" aria-labelledby="transaction-form-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">TRANSACTION DETAILS</p>
            <h2 id="transaction-form-title">{editingId ? 'Edit transaction' : 'Add a transaction'}</h2>
          </div>
          <span className="amount-note">Amounts use two decimal places</span>
        </div>
        <form className="transaction-form" onSubmit={handleSubmit}>
          <label className="form-field">
            <span>Type</span>
            <select value={form.type} onChange={(event) => updateType(event.target.value)}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </label>
          <label className="form-field">
            <span>Amount</span>
            <input
              inputMode="decimal"
              max="90071992547409.91"
              min="0.01"
              onChange={(event) => updateForm('amount', event.target.value)}
              placeholder="0.00"
              step="0.01"
              type="number"
              value={form.amount}
            />
          </label>
          <label className="form-field">
            <span>{form.type === 'income' ? 'Income source' : 'Expense category'}</span>
            <select value={form.category} onChange={(event) => updateForm('category', event.target.value)}>
              {categoriesForType(form.type).map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </label>
          <label className="form-field">
            <span>Date</span>
            <input type="date" value={form.date} onChange={(event) => updateForm('date', event.target.value)} />
          </label>
          <label className="form-field transaction-description">
            <span>Description <small>Optional, up to 280 characters</small></span>
            <input
              maxLength={280}
              onChange={(event) => updateForm('description', event.target.value)}
              placeholder="Add a note"
              type="text"
              value={form.description}
            />
          </label>
          {error && <p className="form-error transaction-message" role="alert">{error}</p>}
          {notice && <p className="form-notice transaction-message" role="status">{notice}</p>}
          <div className="transaction-form-actions">
            {editingId && <button className="button button--quiet" type="button" onClick={cancelEditing}>Cancel edit</button>}
            <button className="button button--primary" disabled={isSaving} type="submit">
              {isSaving ? 'Saving…' : editingId ? 'Save changes' : 'Add transaction'}
            </button>
          </div>
        </form>
      </section>

      <section className="history-section" aria-labelledby="history-title">
        <div className="section-heading history-heading">
          <div>
            <p className="eyebrow">YOUR RECORDS</p>
            <h2 id="history-title">Transaction history</h2>
          </div>
          <span className="history-count">{transactions.length} {transactions.length === 1 ? 'transaction' : 'transactions'}</span>
        </div>

        <div className="transaction-filters" aria-label="Filter transactions">
          <label className="form-field">
            <span>Type</span>
            <select value={filters.type} onChange={(event) => updateFilter('type', event.target.value)}>
              <option value="">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expenses</option>
            </select>
          </label>
          <label className="form-field">
            <span>Category</span>
            <select value={filters.category} onChange={(event) => updateFilter('category', event.target.value)}>
              <option value="">All categories</option>
              {transactionCategories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </label>
          <label className="form-field">
            <span>From date</span>
            <input type="date" value={filters.fromDate} onChange={(event) => updateFilter('fromDate', event.target.value)} />
          </label>
          <label className="form-field">
            <span>To date</span>
            <input type="date" value={filters.toDate} onChange={(event) => updateFilter('toDate', event.target.value)} />
          </label>
          <button className="button button--quiet clear-filters" type="button" onClick={() => setFilters({ type: '', category: '', fromDate: '', toDate: '' })}>Clear filters</button>
        </div>

        {listError && <p className="form-error" role="alert">{listError}</p>}
        {isLoading ? (
          <p className="empty-state" role="status">Loading transactions…</p>
        ) : transactions.length === 0 ? (
          <p className="empty-state">No transactions match these filters yet.</p>
        ) : (
          <ul className="transaction-list">
            {transactions.map((transaction) => (
              <li className="transaction-row" key={transaction.id}>
                <span className={`transaction-type-mark transaction-type-mark--${transaction.type}`} aria-hidden="true">
                  {transaction.type === 'income' ? '+' : '−'}
                </span>
                <div className="transaction-description-block">
                  <strong>{transaction.description || transaction.category}</strong>
                  <span>{transaction.category} <span aria-hidden="true">·</span> {transaction.date}</span>
                </div>
                <span className={`transaction-amount transaction-amount--${transaction.type}`}>
                  {transaction.type === 'income' ? '+' : '−'}{formatMinorUnits(transaction.amountMinor)}
                </span>
                <div className="transaction-row-actions">
                  <button className="text-button" type="button" onClick={() => startEditing(transaction)}>Edit</button>
                  <button className="text-button text-button--danger" type="button" onClick={() => handleDelete(transaction)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="footer">FinTrack <span aria-hidden="true">·</span> Transactions</footer>
    </main>
  );
}
