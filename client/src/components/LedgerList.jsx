import Icon from './Icon.jsx';
import { entryTitle, formatDate, formatMoney, INTENT_LABELS } from '../utils.js';

export default function LedgerList({ transactions, loading, onDelete, deletingId, emptyText = 'No entries yet. Speak your first sale above.' }) {
  if (loading) {
    return <div className="list-state">Loading entries…</div>;
  }
  if (!transactions.length) {
    return (
      <div className="empty-state">
        <div className="empty-icon"><Icon name="sale" size={28} /></div>
        <strong>Abhi koi entry nahi</strong>
        <p>{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="ledger-list">
      {transactions.map((transaction) => (
        <article className="ledger-row" key={transaction.id}>
          <div className={`entry-mark entry-${transaction.type.toLowerCase()}`}>
            <Icon name={transaction.type === 'CREDIT' ? 'credit' : transaction.type === 'PAYMENT' ? 'payment' : transaction.type === 'EXPENSE' ? 'expense' : 'sale'} size={19} />
          </div>
          <div className="entry-body">
            <div className="entry-topline">
              <strong>{entryTitle(transaction)}</strong>
              <span>₹{formatMoney(transaction.amount)}</span>
            </div>
            <div className="entry-meta">
              <span>{INTENT_LABELS[transaction.type]}</span>
              <span>{formatDate(transaction.created_at)}</span>
            </div>
            {transaction.quantity && <small>{transaction.quantity} {transaction.unit} · {transaction.item}</small>}
          </div>
          <button
            type="button"
            className="icon-button delete-button"
            onClick={() => onDelete(transaction)}
            disabled={deletingId === transaction.id}
            aria-label={`Delete ${entryTitle(transaction)} entry`}
            title="Undo this entry"
          >
            <Icon name="trash" size={17} />
          </button>
        </article>
      ))}
    </div>
  );
}
