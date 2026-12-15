import { formatMinorUnits, percentOf } from '../utils/money.js';

export default function CategorySpendingChart({ categories }) {
  if (categories.length === 0) {
    return <p className="chart-empty">No categorized expenses for this month.</p>;
  }

  const largest = categories.reduce((max, item) => {
    const amount = BigInt(item.amountMinor);
    return amount > max ? amount : max;
  }, 0n);

  return (
    <figure className="category-chart" aria-label="Expenses by category">
      {categories.map((item) => (
        <div className="category-chart-row" key={item.category}>
          <div className="category-chart-label">
            <span>{item.category}</span>
            <strong>{formatMinorUnits(item.amountMinor)}</strong>
          </div>
          <div className="chart-track" aria-hidden="true">
            <span className="chart-bar chart-bar--category" style={{ width: `${percentOf(item.amountMinor, largest)}%` }} />
          </div>
        </div>
      ))}
      <figcaption>Expense totals for the selected month.</figcaption>
    </figure>
  );
}
