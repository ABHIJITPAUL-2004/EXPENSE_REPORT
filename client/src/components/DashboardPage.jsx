import { useEffect, useState } from 'react';
import { getDashboardSummary } from '../services/authApi.js';
import { formatMinorUnits } from '../utils/money.js';
import CategorySpendingChart from './CategorySpendingChart.jsx';
import MonthlyFlowChart from './MonthlyFlowChart.jsx';
import RecentTransactions from './RecentTransactions.jsx';

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

export default function DashboardPage({ token, user, onSignOut, onNavigate }) {
  const [month, setMonth] = useState(currentMonth);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setError('');
    setSummary(null);

    getDashboardSummary(token, month)
      .then((result) => {
        if (isCurrent) setSummary(result);
      })
      .catch((requestError) => {
        if (isCurrent) setError(requestError.message);
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => { isCurrent = false; };
  }, [token, month, retryKey]);

  return (
    <main className="page-shell dashboard-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="FinTrack home">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span>FinTrack</span>
        </a>
        <nav className="app-navigation" aria-label="Main navigation">
          <button className="nav-button nav-button--active" type="button" aria-current="page">Dashboard</button>
          <button className="nav-button" type="button" onClick={() => onNavigate('transactions')}>Transactions</button>
          <button className="nav-button" type="button" onClick={() => onNavigate('budgets')}>Budgets</button>
          <button className="nav-button" type="button" onClick={() => onNavigate('reports')}>Reports</button>
        </nav>
        <div className="topbar-account">
          <span className="account-name">{user.name}</span>
          <button className="button button--quiet" type="button" onClick={onSignOut}>Sign out</button>
        </div>
      </header>

      <section className="dashboard-heading" aria-labelledby="dashboard-title">
        <div>
          <p className="eyebrow">YOUR MONEY, IN ONE PLACE</p>
          <h1 id="dashboard-title">Dashboard</h1>
          <p className="intro">A monthly view of your income and spending.</p>
        </div>
        <label className="month-picker">
          <span>Summary month</span>
          <input aria-label="Summary month" type="month" value={month} onChange={(event) => setMonth(event.target.value || currentMonth())} />
        </label>
      </section>

      {error && (
        <div className="dashboard-error" role="alert">
          <p>{error}</p>
          <button className="button button--quiet" type="button" onClick={() => setRetryKey((key) => key + 1)}>Try again</button>
        </div>
      )}

      {isLoading ? (
        <p className="dashboard-loading" role="status">Loading your monthly summary…</p>
      ) : summary && (
        <>
          <section className="summary-cards" aria-label={`${monthLabel(month)} financial summary`}>
            <article className="summary-card summary-card--income">
              <span>Income</span>
              <strong>{formatMinorUnits(summary.totals.incomeMinor)}</strong>
              <small>{summary.totals.transactionCount} records this month</small>
            </article>
            <article className="summary-card summary-card--expense">
              <span>Expenses</span>
              <strong>{formatMinorUnits(summary.totals.expenseMinor)}</strong>
              <small>For {monthLabel(summary.month)}</small>
            </article>
            <article className={`summary-card ${BigInt(summary.totals.netMinor) < 0n ? 'summary-card--negative' : 'summary-card--net'}`}>
              <span>Net</span>
              <strong>{formatMinorUnits(summary.totals.netMinor)}</strong>
              <small>Income minus expenses</small>
            </article>
          </section>

          <section className="dashboard-charts" aria-label="Monthly charts">
            <article className="dashboard-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">MONTHLY TOTALS</p>
                  <h2>Income and expenses</h2>
                </div>
                <span className="panel-month">{monthLabel(summary.month)}</span>
              </div>
              <MonthlyFlowChart incomeMinor={summary.totals.incomeMinor} expenseMinor={summary.totals.expenseMinor} />
            </article>
            <article className="dashboard-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">SPENDING BREAKDOWN</p>
                  <h2>Expenses by category</h2>
                </div>
              </div>
              <CategorySpendingChart categories={summary.categoryExpenses} />
            </article>
          </section>

          <RecentTransactions transactions={summary.recentTransactions} onViewAll={() => onNavigate('transactions')} />
        </>
      )}

      <footer className="footer">FinTrack <span aria-hidden="true">·</span> Dashboard</footer>
    </main>
  );
}
