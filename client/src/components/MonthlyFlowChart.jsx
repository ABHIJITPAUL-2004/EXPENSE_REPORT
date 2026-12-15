import { formatMinorUnits, percentOf } from '../utils/money.js';

export default function MonthlyFlowChart({ incomeMinor, expenseMinor }) {
  const largest = [BigInt(incomeMinor), BigInt(expenseMinor)].reduce((max, value) => (value > max ? value : max), 0n);

  if (largest === 0n) {
    return <p className="chart-empty">No income or expenses recorded for this month.</p>;
  }

  const rows = [
    { label: 'Income', amount: incomeMinor, kind: 'income' },
    { label: 'Expenses', amount: expenseMinor, kind: 'expense' },
  ];

  return (
    <figure className="flow-chart" aria-label="Monthly income and expenses">
      {rows.map((row) => (
        <div className="flow-chart-row" key={row.kind}>
          <div className="flow-chart-label">
            <span>{row.label}</span>
            <strong>{formatMinorUnits(row.amount)}</strong>
          </div>
          <div className="chart-track" aria-hidden="true">
            <span className={`chart-bar chart-bar--${row.kind}`} style={{ width: `${percentOf(row.amount, largest)}%` }} />
          </div>
        </div>
      ))}
      <figcaption>Values are shown in two decimal places.</figcaption>
    </figure>
  );
}
