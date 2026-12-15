import { formatMinorUnits } from '../utils/money.js';

export default function RecentTransactions({ transactions, onViewAll }) {
  return (
    <section className="dashboard-panel recent-panel" aria-labelledby="recent-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">LATEST ACTIVITY</p>
          <h2 id="recent-title">Recent transactions</h2>
        </div>
        <button className="text-button" type="button" onClick={onViewAll}>View all</button>
      </div>
      {transactions.length === 0 ? (
        <p className="chart-empty recent-empty">No transactions yet. Add one from Transactions.</p>
      ) : (
        <ul className="recent-list">
          {transactions.map((transaction) => (
            <li className="recent-row" key={transaction.id}>
              <span className={`transaction-type-mark transaction-type-mark--${transaction.type}`} aria-hidden="true">
                {transaction.type === 'income' ? '+' : '−'}
              </span>
              <div className="recent-row-description">
                <strong>{transaction.description || transaction.category}</strong>
                <span>{transaction.category} <span aria-hidden="true">·</span> {transaction.date}</span>
              </div>
              <span className={`transaction-amount transaction-amount--${transaction.type}`}>
                {transaction.type === 'income' ? '+' : '−'}{formatMinorUnits(transaction.amountMinor)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
