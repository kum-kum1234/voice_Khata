import Icon from './Icon.jsx';
import LedgerList from './LedgerList.jsx';
import { formatMoney } from '../utils.js';

export default function CustomerDetail({ customer, transactions, loading, deletingId, onBack, onDelete }) {
  return (
    <div className="customer-detail">
      <button type="button" className="back-button" onClick={onBack}>
        <Icon name="back" size={18} /> All customers
      </button>
      <div className="customer-hero">
        <div className="customer-avatar">{customer.name.slice(0, 1).toUpperCase()}</div>
        <div>
          <span className="eyebrow">Customer hisaab</span>
          <h3>{customer.name}</h3>
          <p>Total udhaar ₹{formatMoney(customer.credit_total)} · Payment ₹{formatMoney(customer.payment_total)}</p>
        </div>
      </div>
      <div className={`balance-panel ${customer.balance > 0 ? 'has-due' : 'is-clear'}`}>
        <span>{customer.balance > 0 ? 'Baaki hai' : 'Hisaab clear'}</span>
        <strong>₹{formatMoney(customer.balance)}</strong>
      </div>
      <div className="subheading"><h4>Entry history</h4><span>{transactions.length} entries</span></div>
      <LedgerList
        transactions={transactions}
        loading={loading}
        onDelete={onDelete}
        deletingId={deletingId}
        emptyText="No entries for this customer yet."
      />
    </div>
  );
}
