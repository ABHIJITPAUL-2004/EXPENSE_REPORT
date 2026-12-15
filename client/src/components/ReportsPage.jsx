import { useEffect, useState } from 'react';
import { getReportSummary } from '../services/authApi.js';
import { formatMinorUnits, percentOf } from '../utils/money.js';

function currentUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

function firstDayOfMonth(date) {
  return `${date.slice(0, 7)}-01`;
}

function periodLabel(period, granularity) {
  const date = new Date(`${period.length === 7 ? `${period}-01` : period}T00:00:00.000Z`);
  const options = granularity === 'month'
    ? { month: 'short', year: 'numeric', timeZone: 'UTC' }
    : { month: 'short', day: 'numeric', timeZone: 'UTC' };
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

function maxForTrend(periods) {
  return periods.reduce((max, item) => {
    const income = BigInt(item.incomeMinor);
    const expense = BigInt(item.expenseMinor);
    return [income, expense].reduce((current, value) => value > current ? value : current, max);
  }, 0n);
}

const PIE_COLORS = [
  { top: '#176b4b', side: '#104a36' },
  { top: '#4d91a3', side: '#356d7a' },
  { top: '#e0a344', side: '#ad7428' },
  { top: '#d27560', side: '#9e4e41' },
  { top: '#687fc0', side: '#495b91' },
  { top: '#9174b6', side: '#68528a' },
  { top: '#b28a47', side: '#80632f' },
  { top: '#65a27d', side: '#477558' },
  { top: '#bd6b78', side: '#8b4a57' },
  { top: '#7f8e8a', side: '#596763' },
];

const PIE_CENTER_X = 160;
const PIE_CENTER_Y = 84;
const PIE_RADIUS_X = 132;
const PIE_RADIUS_Y = 76;
const PIE_DEPTH = 22;

function piePoint(degrees) {
  const radians = (degrees - 90) * Math.PI / 180;
  return {
    x: PIE_CENTER_X + PIE_RADIUS_X * Math.cos(radians),
    y: PIE_CENTER_Y + PIE_RADIUS_Y * Math.sin(radians),
  };
}

function pieSectorPath(start, end) {
  if (end - start >= 359.999) {
    return `M ${PIE_CENTER_X} ${PIE_CENTER_Y} m 0 -${PIE_RADIUS_Y} a ${PIE_RADIUS_X} ${PIE_RADIUS_Y} 0 1 1 0 ${PIE_RADIUS_Y * 2} a ${PIE_RADIUS_X} ${PIE_RADIUS_Y} 0 1 1 0 -${PIE_RADIUS_Y * 2}`;
  }

  const startPoint = piePoint(start);
  const endPoint = piePoint(end);
  const largeArc = end - start > 180 ? 1 : 0;
  return `M ${PIE_CENTER_X} ${PIE_CENTER_Y} L ${startPoint.x} ${startPoint.y} A ${PIE_RADIUS_X} ${PIE_RADIUS_Y} 0 ${largeArc} 1 ${endPoint.x} ${endPoint.y} Z`;
}

function buildPieSlices(categories) {
  const positiveCategories = categories
    .map((item) => ({ ...item, amount: BigInt(item.amountMinor) }))
    .filter((item) => item.amount > 0n);
  const total = positiveCategories.reduce((sum, item) => sum + item.amount, 0n);
  let cumulative = 0n;

  return positiveCategories.map((item, index) => {
    const start = Number((cumulative * 360000000n) / total) / 1000000;
    cumulative += item.amount;
    const end = index === positiveCategories.length - 1
      ? 360
      : Number((cumulative * 360000000n) / total) / 1000000;
    const colors = PIE_COLORS[index % PIE_COLORS.length];

    return {
      ...item,
      color: colors.top,
      sideColor: colors.side,
      percentage: Number((item.amount * 10000n) / total) / 100,
      path: pieSectorPath(start, end),
    };
  });
}

function ReportsNavigation({ user, onNavigate, onSignOut }) {
  return (
    <header className="topbar">
      <a className="brand" href="/" aria-label="FinTrack home">
        <span className="brand-mark" aria-hidden="true">F</span>
        <span>FinTrack</span>
      </a>
      <nav className="app-navigation" aria-label="Main navigation">
        <button className="nav-button" type="button" onClick={() => onNavigate('dashboard')}>Dashboard</button>
        <button className="nav-button" type="button" onClick={() => onNavigate('transactions')}>Transactions</button>
        <button className="nav-button" type="button" onClick={() => onNavigate('budgets')}>Budgets</button>
        <button className="nav-button nav-button--active" type="button" aria-current="page">Reports</button>
      </nav>
      <div className="topbar-account">
        <span className="account-name">{user.name}</span>
        <button className="button button--quiet" type="button" onClick={onSignOut}>Sign out</button>
      </div>
    </header>
  );
}

function TrendChart({ trend }) {
  if (trend.periods.length === 0) {
    return <p className="chart-empty">No transactions in this date range.</p>;
  }

  const largest = maxForTrend(trend.periods);

  return (
    <div className="report-trend" aria-label={`${trend.granularity} income and expense trend`}>
      <div className="report-legend" aria-hidden="true">
        <span><i className="report-legend-income" />Income</span>
        <span><i className="report-legend-expense" />Expenses</span>
      </div>
      {trend.periods.map((period) => (
        <div className="report-trend-row" key={period.period}>
          <strong>{periodLabel(period.period, trend.granularity)}</strong>
          <div className="report-trend-bars" aria-hidden="true">
            <span className="report-trend-bar report-trend-bar--income" style={{ width: `${percentOf(period.incomeMinor, largest)}%` }} />
            <span className="report-trend-bar report-trend-bar--expense" style={{ width: `${percentOf(period.expenseMinor, largest)}%` }} />
          </div>
          <div className="report-trend-values">
            <span>Income {formatMinorUnits(period.incomeMinor)}</span>
            <span>Expenses {formatMinorUnits(period.expenseMinor)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function CategoryBreakdown({ categories }) {
  if (categories.length === 0) {
    return <p className="chart-empty">No expenses in this date range.</p>;
  }

  const slices = buildPieSlices(categories);
  const total = slices.reduce((sum, item) => sum + item.amount, 0n);
  const largest = categories.reduce((max, item) => {
    const amount = BigInt(item.amountMinor);
    return amount > max ? amount : max;
  }, 0n);

  return (
    <>
      <figure className="report-category-pie">
        <svg viewBox="0 0 320 202" role="img" aria-labelledby="report-pie-title report-pie-description">
          <title id="report-pie-title">Expenses by category</title>
          <desc id="report-pie-description">
            {slices.map((item) => `${item.category}: ${item.percentage}%`).join(', ')}
          </desc>
          <ellipse cx={PIE_CENTER_X} cy={PIE_CENTER_Y + PIE_DEPTH + PIE_RADIUS_Y + 1} rx="116" ry="13" fill="#163a2d" opacity="0.12" />
          {slices.map((item) => (
            <path
              key={`${item.category}-side`}
              d={item.path}
              transform={`translate(0 ${PIE_DEPTH})`}
              fill={item.sideColor}
              stroke={item.sideColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          ))}
          {slices.map((item) => (
            <path
              key={item.category}
              d={item.path}
              fill={item.color}
              stroke="#f8fbf8"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          ))}
        </svg>
        <figcaption>Share of expenses by category</figcaption>
      </figure>

      <ul className="report-category-list">
        {categories.map((item, index) => {
          const amount = BigInt(item.amountMinor);
          const slice = slices.find((entry) => entry.category === item.category);
          const percentage = total > 0n ? Number((amount * 10000n) / total) / 100 : 0;

          return (
            <li className="report-category-row" key={item.category}>
              <div className="report-category-heading">
                <strong>
                  <span className="report-category-swatch" style={{ backgroundColor: slice?.color || PIE_COLORS[index % PIE_COLORS.length].top }} aria-hidden="true" />
                  {item.category}
                </strong>
                <span>{formatMinorUnits(item.amountMinor)}</span>
              </div>
              <div className="report-category-track" aria-hidden="true">
                <span style={{ width: `${percentOf(item.amountMinor, largest)}%`, backgroundColor: slice?.color || PIE_COLORS[index % PIE_COLORS.length].top }} />
              </div>
              <small>{percentage}% · {item.transactionCount} {item.transactionCount === 1 ? 'expense' : 'expenses'}</small>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function ReportsPage({ token, user, onSignOut, onNavigate }) {
  const [initialToDate] = useState(currentUtcDate);
  const [fromDate, setFromDate] = useState(() => firstDayOfMonth(initialToDate));
  const [toDate, setToDate] = useState(initialToDate);
  const [appliedPeriod, setAppliedPeriod] = useState(() => ({
    fromDate: firstDayOfMonth(initialToDate),
    toDate: initialToDate,
  }));
  const [summary, setSummary] = useState(null);
  const [filterError, setFilterError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setRequestError('');
    setSummary(null);

    getReportSummary(token, appliedPeriod.fromDate, appliedPeriod.toDate)
      .then((result) => {
        if (isCurrent) setSummary(result);
      })
      .catch((error) => {
        if (isCurrent) setRequestError(error.message);
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => { isCurrent = false; };
  }, [token, appliedPeriod, retryKey]);

  function handleFilterSubmit(event) {
    event.preventDefault();
    setFilterError('');
    if (!fromDate || !toDate) {
      setFilterError('Choose both a start date and an end date.');
      return;
    }
    if (fromDate > toDate) {
      setFilterError('The start date must be on or before the end date.');
      return;
    }
    setAppliedPeriod({ fromDate, toDate });
  }

  return (
    <main className="page-shell reports-shell">
      <ReportsNavigation user={user} onNavigate={onNavigate} onSignOut={onSignOut} />

      <section className="reports-heading" aria-labelledby="reports-title">
        <div>
          <p className="eyebrow">UNDERSTAND YOUR CASH FLOW</p>
          <h1 id="reports-title">Reports &amp; analytics</h1>
          <p className="intro">Compare income and expenses and see where spending is concentrated.</p>
        </div>
      </section>

      <form className="report-filters" onSubmit={handleFilterSubmit} aria-label="Report date filters">
        <label className="form-field">
          <span>From</span>
          <input type="date" required value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
        </label>
        <label className="form-field">
          <span>To</span>
          <input type="date" required value={toDate} onChange={(event) => setToDate(event.target.value)} />
        </label>
        <button className="button button--primary" type="submit">Apply dates</button>
      </form>

      {filterError && <p className="form-error report-message" role="alert">{filterError}</p>}
      {requestError && (
        <div className="dashboard-error" role="alert">
          <p>{requestError}</p>
          <button className="button button--quiet" type="button" onClick={() => setRetryKey((key) => key + 1)}>Try again</button>
        </div>
      )}

      {isLoading ? (
        <p className="dashboard-loading" role="status">Loading financial report…</p>
      ) : summary && (
        <>
          <p className="report-period-label">Showing {summary.period.fromDate} through {summary.period.toDate} (UTC)</p>
          <section className="summary-cards report-summary-cards" aria-label="Financial report summary">
            <article className="summary-card summary-card--income">
              <span>Income</span>
              <strong>{formatMinorUnits(summary.totals.incomeMinor)}</strong>
              <small>For the selected period</small>
            </article>
            <article className="summary-card summary-card--expense">
              <span>Expenses</span>
              <strong>{formatMinorUnits(summary.totals.expenseMinor)}</strong>
              <small>{summary.totals.transactionCount} transactions in period</small>
            </article>
            <article className={`summary-card ${BigInt(summary.totals.netMinor) < 0n ? 'summary-card--negative' : 'summary-card--net'}`}>
              <span>Net</span>
              <strong>{formatMinorUnits(summary.totals.netMinor)}</strong>
              <small>Income minus expenses</small>
            </article>
          </section>

          <section className="report-panels" aria-label="Financial analytics">
            <article className="dashboard-panel report-panel">
              <div className="panel-heading">
                <div><p className="eyebrow">CASH FLOW</p><h2>Income and expenses over time</h2></div>
                <span className="panel-month">By {summary.trend.granularity}</span>
              </div>
              <TrendChart trend={summary.trend} />
            </article>
            <article className="dashboard-panel report-panel">
              <div className="panel-heading">
                <div><p className="eyebrow">SPENDING MIX</p><h2>Expenses by category</h2></div>
              </div>
              <CategoryBreakdown categories={summary.categoryExpenses} />
            </article>
          </section>
        </>
      )}

      <footer className="footer">FinTrack <span aria-hidden="true">·</span> Reports</footer>
    </main>
  );
}
