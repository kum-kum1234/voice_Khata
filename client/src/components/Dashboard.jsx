import Icon from './Icon.jsx';
import { formatMoney } from '../utils.js';

const cards = [
  { key: 'sales', label: 'Aaj ki bikri', hindi: 'Today’s sales', icon: 'sale', tone: 'green' },
  { key: 'credit', label: 'Udhaar diya', hindi: 'Credit given', icon: 'credit', tone: 'amber' },
  { key: 'payments', label: 'Payment aaya', hindi: 'Payments received', icon: 'payment', tone: 'blue' },
  { key: 'expenses', label: 'Kharcha', hindi: 'Expenses', icon: 'expense', tone: 'rose' },
];

export default function Dashboard({ summary, loading, onSpeakSummary }) {
  return (
    <section className="summary-section" aria-labelledby="summary-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Aaj ka hisaab</span>
          <h2 id="summary-title">Today at a glance</h2>
        </div>
        <button type="button" className="text-button" onClick={onSpeakSummary} disabled={loading}>
          <Icon name="volume" size={18} />
          Sunayein
        </button>
      </div>
      <div className="summary-grid">
        {cards.map((card) => (
          <article className={`summary-card tone-${card.tone}`} key={card.key}>
            <div className="summary-icon"><Icon name={card.icon} size={21} /></div>
            <div>
              <span className="summary-label">{card.label}</span>
              <strong>{loading ? '—' : `₹${formatMoney(summary[card.key])}`}</strong>
              <small>{card.hindi}</small>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
