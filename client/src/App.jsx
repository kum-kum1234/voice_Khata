import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { useSpeech } from './hooks/useSpeech.js';
import Icon from './components/Icon.jsx';
import Dashboard from './components/Dashboard.jsx';
import MicButton from './components/MicButton.jsx';
import ConfirmCard from './components/ConfirmCard.jsx';
import LedgerList from './components/LedgerList.jsx';
import CustomerDetail from './components/CustomerDetail.jsx';
import { formatMoney } from './utils.js';

const EMPTY_SUMMARY = { sales: 0, credit: 0, payments: 0, expenses: 0, entry_count: 0 };
const EXAMPLES = [
  'Aaj 5 kilo aloo bike 200 rupaye',
  'Ramesh ko 500 rupaye udhaar diya',
  'Ramesh ne 300 rupaye diye',
  'Ramesh ka kitna baaki hai?',
  'Aaj ki bikri kitni hui?',
];

export default function App() {
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [transactions, setTransactions] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('recent');
  const [selectedCustomerName, setSelectedCustomerName] = useState(null);
  const [customerHistory, setCustomerHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [draft, setDraft] = useState(null);
  const [draftKey, setDraftKey] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [language, setLanguage] = useState('hi-IN');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const {
    listening, transcript, error: speechError, supported,
    start, stop, reset: resetSpeech, speak,
  } = useSpeech({ language });

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setDashboardLoading(true);
    try {
      const [summaryData, transactionData, customerData] = await Promise.all([
        api.today(),
        api.transactions(),
        api.customers(),
      ]);
      setSummary(summaryData);
      setTransactions(transactionData.transactions);
      setCustomers(customerData.customers);
      return true;
    } catch (loadError) {
      setError(loadError.message);
      return false;
    } finally {
      if (!silent) setDashboardLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async (name) => {
    setHistoryLoading(true);
    try {
      const data = await api.transactions({ customer: name });
      setCustomerHistory(data.transactions);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    resetSpeech();
  }, [language, resetSpeech]);

  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.name === selectedCustomerName) || null,
    [customers, selectedCustomerName],
  );

  const saveDraft = useCallback(async () => {
    if (!draft || saving) return;
    const needsCustomer = draft.intent === 'CREDIT' || draft.intent === 'PAYMENT';
    if (!(Number(draft.amount) > 0) || (needsCustomer && !String(draft.customer || '').trim())) {
      setError('Amount aur customer ka naam check karein.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const saved = await api.saveTransaction({
        type: draft.intent,
        customer: draft.customer,
        item: draft.item,
        quantity: draft.quantity,
        unit: draft.unit,
        amount: Number(draft.amount),
        raw_text: draft.raw_text,
      });
      const amount = formatMoney(saved.amount);
      const subject = saved.customer || saved.item || 'Entry';
      const spokenEntry = saved.type === 'CREDIT'
        ? `${saved.customer} ko ${amount} rupaye udhaar likh diya`
        : saved.type === 'PAYMENT'
          ? `${saved.customer} ka ${amount} rupaye payment jama ho gaya`
          : saved.type === 'EXPENSE'
            ? `${amount} rupaye ka kharcha likh diya`
            : `${saved.item || 'Entry'} ki ${amount} rupaye ki sale`;
      setDraft(null);
      setTypedText('');
      setNotice(`Save ho gaya. ${subject} ₹${amount}.`);
      speak(`Save ho gaya. ${spokenEntry}`);
      await loadDashboard({ silent: true });
      if (selectedCustomerName && selectedCustomerName.toLowerCase() === String(saved.customer || '').toLowerCase()) {
        await loadHistory(selectedCustomerName);
      }
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }, [draft, saving, speak, loadDashboard, selectedCustomerName, loadHistory]);

  const handleText = useCallback(async (value) => {
    const text = String(value || '').trim();
    if (!text) {
      setError('Kuch boliye ya likhein — empty entry save nahi hogi.');
      return;
    }

    const command = text.toLowerCase().replace(/[?.!]/g, '').replace(/\s+/g, ' ').trim();
    if (draft && ['haan', 'ha', 'han', 'yes', 'ok', 'save', 'save karo', 'haan save'].includes(command)) {
      await saveDraft();
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api.parse(text);
      if (result.intent === 'UNKNOWN') {
        setDraft(null);
        const message = 'Samajh nahi aaya. Sale, udhaar, payment ya balance poochh ke dobara boliye.';
        setNotice(message);
        speak(message);
        return;
      }

      if (result.intent === 'QUERY_BALANCE') {
        setDraft(null);
        if (!result.customer) throw new Error('Customer ka naam boliye, jaise “Ramesh ka kitna baaki hai?”');
        const balance = await api.balance(result.customer);
        const message = `${result.customer} ka ${formatMoney(balance.balance)} rupaye baaki hai.`;
        setNotice(message);
        speak(message);
        return;
      }

      if (result.intent === 'QUERY_SALES') {
        setDraft(null);
        const today = await api.today();
        const message = `Aaj ki bikri ${formatMoney(today.sales)} rupaye hui.`;
        setNotice(message);
        speak(message);
        return;
      }

      const nextDraft = { ...result, raw_text: text };
      setDraft(nextDraft);
      setDraftKey((value) => value + 1);
      setNotice('Entry check karein. Save ke liye “haan” boliye ya button dabayein.');
      speak(result.reply_text);
    } catch (parseError) {
      setError(parseError.message);
    } finally {
      setBusy(false);
    }
  }, [draft, saveDraft, speak]);

  const openCustomer = (name) => {
    setSelectedCustomerName(name);
    setActiveTab('customers');
    setError('');
    loadHistory(name);
  };

  const deleteEntry = useCallback(async (transaction) => {
    setDeletingId(transaction.id);
    setError('');
    try {
      await api.deleteTransaction(transaction.id);
      setNotice(`${transaction.customer || transaction.item || 'Entry'} ki entry undo ho gayi.`);
      await loadDashboard({ silent: true });
      if (selectedCustomerName) await loadHistory(selectedCustomerName);
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeletingId(null);
    }
  }, [loadDashboard, selectedCustomerName, loadHistory]);

  const speakSummary = () => {
    const message = `Aaj ki bikri ${formatMoney(summary.sales)} rupaye, udhaar ${formatMoney(summary.credit)} rupaye, payment ${formatMoney(summary.payments)} rupaye, aur kharcha ${formatMoney(summary.expenses)} rupaye.`;
    setNotice(message);
    speak(message);
  };

  const loadDemo = async () => {
    if (!window.confirm('Load 3 demo customers and a week of sample entries? This only works when your ledger is empty.')) return;
    setBusy(true);
    setError('');
    try {
      await api.seedDemo();
      setSettingsOpen(false);
      setSelectedCustomerName(null);
      setActiveTab('recent');
      setNotice('Demo data loaded. Try asking “Ramesh ka kitna baaki hai?”');
      await loadDashboard({ silent: true });
    } catch (demoError) {
      setError(demoError.message);
    } finally {
      setBusy(false);
    }
  };

  const visibleError = error || speechError;
  const totalDue = customers.reduce((total, customer) => total + Math.max(0, Number(customer.balance)), 0);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark"><Icon name="shop" size={27} /></div>
          <div>
            <div className="brand-name">Voice Khata</div>
            <p>Boliye, hisaab ho jayega.</p>
          </div>
        </div>
        <div className="header-actions">
          <div className="language-switch" aria-label="Speech language">
            <button type="button" className={language === 'hi-IN' ? 'active' : ''} onClick={() => setLanguage('hi-IN')}>हिंदी</button>
            <button type="button" className={language === 'en-IN' ? 'active' : ''} onClick={() => setLanguage('en-IN')}>English</button>
          </div>
          <div className="settings-wrap">
            <button
              type="button"
              className="icon-button settings-button"
              onClick={() => setSettingsOpen((value) => !value)}
              aria-label="Open settings"
              aria-expanded={settingsOpen}
            >
              <Icon name="settings" size={21} />
            </button>
            {settingsOpen && (
              <div className="settings-popover">
                <div className="popover-heading"><strong>Demo settings</strong><button type="button" className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><Icon name="close" size={16} /></button></div>
                <p>Load sample data for a presentation or first look.</p>
                <button type="button" className="button button-primary full-width" onClick={loadDemo} disabled={busy}>Load demo data</button>
                <small>Only available when the ledger is empty. Your real entries are never replaced.</small>
              </div>
            )}
          </div>
        </div>
      </header>

      <main>
        <Dashboard summary={summary} loading={dashboardLoading} onSpeakSummary={speakSummary} />

        <div className="workspace-grid">
          <section className="panel voice-panel" aria-labelledby="voice-title">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Meri dukaan</span>
                <h2 id="voice-title">Aaj kya karna hai?</h2>
              </div>
              <span className="secure-badge">No API key needed</span>
            </div>

            <MicButton
              listening={listening}
              supported={supported}
              disabled={busy || saving}
              onStart={() => start(handleText)}
              onStop={stop}
            />

            <div className={`transcript-box ${listening ? 'is-live' : ''}`} aria-live="polite">
              {transcript || (listening ? 'Sun raha hoon…' : 'Aapki awaaz yahan dikhegi')}
            </div>

            <form className="typed-form" onSubmit={(event) => { event.preventDefault(); handleText(typedText); setTypedText(''); }}>
              <label htmlFor="typed-entry">Ya yahan likhein</label>
              <div className="input-action">
                <input
                  id="typed-entry"
                  value={typedText}
                  onChange={(event) => setTypedText(event.target.value)}
                  placeholder="Jaise: Ramesh ko 500 udhaar diya"
                  maxLength={1000}
                  disabled={busy || saving}
                />
                <button type="submit" className="send-button" disabled={!typedText.trim() || busy || saving} aria-label="Parse typed entry">
                  <Icon name="arrow" size={20} />
                </button>
              </div>
            </form>

            <div className="examples">
              <span>Try saying</span>
              <div className="example-chips">
                {EXAMPLES.map((example) => (
                  <button type="button" key={example} onClick={() => handleText(example)} disabled={busy || saving}>{example}</button>
                ))}
              </div>
            </div>

            {busy && <div className="inline-status"><span className="spinner" /> Samajh raha hoon…</div>}
            {visibleError && <div className="alert alert-error" role="alert">{visibleError}</div>}
            {notice && !visibleError && <div className="alert alert-success" role="status">{notice}</div>}

            {draft && (
              <ConfirmCard
                key={draftKey}
                result={draft}
                onChange={setDraft}
                onSave={saveDraft}
                onCancel={() => { setDraft(null); setNotice(''); }}
                saving={saving}
              />
            )}
          </section>

          <section className="panel records-panel" aria-labelledby="records-title">
            {selectedCustomer ? (
              <CustomerDetail
                customer={selectedCustomer}
                transactions={customerHistory}
                loading={historyLoading}
                deletingId={deletingId}
                onBack={() => { setSelectedCustomerName(null); setCustomerHistory([]); }}
                onDelete={deleteEntry}
              />
            ) : (
              <>
                <div className="records-heading">
                  <div>
                    <span className="eyebrow">Aapka khata</span>
                    <h2 id="records-title">Recent hisaab</h2>
                  </div>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => transactions[0] && deleteEntry(transactions[0])}
                    disabled={!transactions.length || Boolean(deletingId)}
                  >
                    <Icon name="back" size={17} /> Undo last
                  </button>
                </div>

                <div className="tabs" role="tablist" aria-label="Ledger view">
                  <button type="button" role="tab" aria-selected={activeTab === 'recent'} className={activeTab === 'recent' ? 'active' : ''} onClick={() => setActiveTab('recent')}>Recent entries</button>
                  <button type="button" role="tab" aria-selected={activeTab === 'customers'} className={activeTab === 'customers' ? 'active' : ''} onClick={() => setActiveTab('customers')}>Customers <span>{customers.length}</span></button>
                </div>

                {activeTab === 'recent' ? (
                  <LedgerList
                    transactions={transactions}
                    loading={dashboardLoading}
                    onDelete={deleteEntry}
                    deletingId={deletingId}
                  />
                ) : (
                  <div className="customer-list">
                    {dashboardLoading ? <div className="list-state">Loading customers…</div> : customers.length ? (
                      <>
                        <div className="due-summary"><span>Total udhaar baaki</span><strong>₹{formatMoney(totalDue)}</strong></div>
                        {customers.map((customer) => (
                          <button type="button" className="customer-row" key={customer.id} onClick={() => openCustomer(customer.name)}>
                            <div className="customer-avatar">{customer.name.slice(0, 1).toUpperCase()}</div>
                            <div className="customer-row-body">
                              <strong>{customer.name}</strong>
                              <span>{customer.balance > 0 ? 'Udhaar baaki' : 'Hisaab clear'}</span>
                            </div>
                            <div className={`customer-balance ${customer.balance > 0 ? 'has-due' : 'is-clear'}`}>
                              <strong>₹{formatMoney(customer.balance)}</strong>
                              <small>{customer.balance > 0 ? 'due' : 'clear'}</small>
                            </div>
                            <Icon name="arrow" size={17} />
                          </button>
                        ))}
                      </>
                    ) : (
                      <div className="empty-state">
                        <div className="empty-icon"><Icon name="user" size={28} /></div>
                        <strong>Customers yahan aayenge</strong>
                        <p>Udhaar ya payment save karte hi customer ka hisaab ban jayega.</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>

      <footer className="app-footer">
        <span><Icon name="check" size={15} /> Works without paid API keys</span>
        <span>Data is stored locally in SQLite</span>
      </footer>
    </div>
  );
}
