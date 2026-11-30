import { useState } from 'react';
import Icon from './Icon.jsx';
import { formatMoney, INTENT_LABELS } from '../utils.js';

const units = ['kg', 'gram', 'litre', 'dozen', 'piece', 'packet'];

export default function ConfirmCard({ result, onChange, onSave, onCancel, saving }) {
  const [editing, setEditing] = useState(false);
  const needsCustomer = result.intent === 'CREDIT' || result.intent === 'PAYMENT';
  const valid = Number(result.amount) > 0 && (!needsCustomer || String(result.customer || '').trim());

  const patch = (changes) => onChange({ ...result, ...changes });
  const description = result.intent === 'SALE'
    ? `${result.item || 'Item'}${result.quantity ? ` · ${result.quantity} ${result.unit || ''}` : ''}`
    : result.intent === 'CREDIT'
      ? `${result.customer} ko udhaar`
      : result.intent === 'PAYMENT'
        ? `${result.customer} se payment`
        : result.item || 'Shop expense';

  return (
    <section className="confirm-card" aria-labelledby="confirm-title">
      <div className="confirm-header">
        <div>
          <span className="eyebrow">Confirm entry</span>
          <h3 id="confirm-title">{INTENT_LABELS[result.intent]}</h3>
        </div>
        <span className="confidence">{Math.round(result.confidence * 100)}% match</span>
      </div>

      <p className="heard-text">“{result.raw_text}”</p>

      {editing ? (
        <div className="edit-grid">
          <label>
            Entry type
            <select value={result.intent} onChange={(event) => patch({ intent: event.target.value })}>
              {Object.entries(INTENT_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label>
            Amount (₹)
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={result.amount ?? ''}
              onChange={(event) => patch({ amount: event.target.value })}
              autoFocus
            />
          </label>
          {needsCustomer && (
            <label>
              Customer
              <input
                value={result.customer || ''}
                onChange={(event) => patch({ customer: event.target.value })}
                placeholder="Customer name"
              />
            </label>
          )}
          {(result.intent === 'SALE' || result.intent === 'EXPENSE') && (
            <label>
              Item / detail
              <input value={result.item || ''} onChange={(event) => patch({ item: event.target.value })} />
            </label>
          )}
          {result.intent === 'SALE' && (
            <>
              <label>
                Quantity
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={result.quantity ?? ''}
                  onChange={(event) => patch({ quantity: event.target.value })}
                />
              </label>
              <label>
                Unit
                <select value={result.unit || ''} onChange={(event) => patch({ unit: event.target.value })}>
                  <option value="">None</option>
                  {units.map((unit) => <option value={unit} key={unit}>{unit}</option>)}
                </select>
              </label>
            </>
          )}
        </div>
      ) : (
        <div className="confirm-details">
          <div>
            <span>{description}</span>
            <strong>₹{formatMoney(result.amount)}</strong>
          </div>
          <p>{result.reply_text}</p>
        </div>
      )}

      {!valid && <p className="field-error">Amount aur customer ka naam check karein.</p>}

      <div className="confirm-actions">
        <button type="button" className="button button-quiet" onClick={onCancel} disabled={saving}>
          <Icon name="close" size={17} /> Cancel
        </button>
        <button type="button" className="button button-quiet" onClick={() => setEditing((value) => !value)} disabled={saving}>
          <Icon name="edit" size={17} /> {editing ? 'Done editing' : 'Edit'}
        </button>
        <button type="button" className="button button-primary" onClick={onSave} disabled={!valid || saving}>
          <Icon name="check" size={18} /> {saving ? 'Saving…' : editing ? 'Confirm save' : 'Save'}
        </button>
      </div>
      <p className="voice-hint">You can also say <strong>“haan”</strong> to save.</p>
    </section>
  );
}
