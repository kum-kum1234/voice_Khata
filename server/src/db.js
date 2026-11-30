import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export const TRANSACTION_TYPES = new Set(['SALE', 'CREDIT', 'PAYMENT', 'EXPENSE']);

const schema = `
  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK (type IN ('SALE', 'CREDIT', 'PAYMENT', 'EXPENSE')),
    customer_id INTEGER REFERENCES customers(id) ON DELETE CASCADE,
    item TEXT,
    quantity REAL,
    unit TEXT,
    amount REAL NOT NULL CHECK (amount > 0),
    raw_text TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE INDEX IF NOT EXISTS idx_transactions_created_at
    ON transactions(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_transactions_customer_id
    ON transactions(customer_id);
`;

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
  }
}

export function openDatabase(filename = ':memory:') {
  if (filename !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
  }

  const db = new Database(filename);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(schema);
  return db;
}

function cleanOptionalText(value, label, maxLength) {
  if (value === undefined || value === null || value === '') return null;
  const text = String(value).trim();
  if (!text) return null;
  if (text.length > maxLength) {
    throw new ValidationError(`${label} must be ${maxLength} characters or fewer.`);
  }
  return text;
}

function ensureCustomer(db, rawName) {
  const name = cleanOptionalText(rawName, 'Customer name', 80);
  if (!name) return null;

  const existing = db.prepare('SELECT id FROM customers WHERE name = ? COLLATE NOCASE').get(name);
  if (existing) return existing.id;

  const result = db.prepare('INSERT INTO customers (name) VALUES (?)').run(name);
  return Number(result.lastInsertRowid);
}

export function createTransaction(db, input, createdAt) {
  const type = String(input.type || '').trim().toUpperCase();
  if (!TRANSACTION_TYPES.has(type)) {
    throw new ValidationError('Type must be SALE, CREDIT, PAYMENT, or EXPENSE.');
  }

  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ValidationError('Amount must be a number greater than zero.');
  }

  const customerName = cleanOptionalText(input.customer, 'Customer name', 80);
  if ((type === 'CREDIT' || type === 'PAYMENT') && !customerName) {
    throw new ValidationError(`${type} entries need a customer name.`);
  }

  let quantity = null;
  if (input.quantity !== undefined && input.quantity !== null && input.quantity !== '') {
    quantity = Number(input.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new ValidationError('Quantity must be a number greater than zero.');
    }
  }

  const result = db.prepare(`
    INSERT INTO transactions
      (type, customer_id, item, quantity, unit, amount, raw_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))
  `).run(
    type,
    customerName ? ensureCustomer(db, customerName) : null,
    cleanOptionalText(input.item, 'Item', 120),
    quantity,
    cleanOptionalText(input.unit, 'Unit', 30),
    amount,
    cleanOptionalText(input.raw_text ?? input.rawText, 'Original text', 1000),
    createdAt || null,
  );

  return getTransaction(db, Number(result.lastInsertRowid));
}

export function getTransaction(db, id) {
  return db.prepare(`
    SELECT t.*, c.name AS customer
    FROM transactions t
    LEFT JOIN customers c ON c.id = t.customer_id
    WHERE t.id = ?
  `).get(id);
}

export function listTransactions(db, { limit = 50, customer } = {}) {
  const safeLimit = Math.min(Math.max(Number.parseInt(limit, 10) || 50, 1), 200);
  if (customer) {
    return db.prepare(`
      SELECT t.*, c.name AS customer
      FROM transactions t
      JOIN customers c ON c.id = t.customer_id
      WHERE c.name = ? COLLATE NOCASE
      ORDER BY t.id DESC
      LIMIT ?
    `).all(String(customer), safeLimit);
  }
  return db.prepare(`
    SELECT t.*, c.name AS customer
    FROM transactions t
    LEFT JOIN customers c ON c.id = t.customer_id
    ORDER BY t.id DESC
    LIMIT ?
  `).all(safeLimit);
}

export function deleteTransaction(db, id) {
  return db.prepare('DELETE FROM transactions WHERE id = ?').run(id).changes > 0;
}

export function getCustomerNames(db) {
  return db.prepare('SELECT name FROM customers ORDER BY name COLLATE NOCASE').all()
    .map((row) => row.name);
}

export function listCustomers(db) {
  return db.prepare(`
    SELECT
      c.id,
      c.name,
      c.created_at,
      COALESCE(SUM(CASE t.type WHEN 'CREDIT' THEN t.amount ELSE 0 END), 0) AS credit_total,
      COALESCE(SUM(CASE t.type WHEN 'PAYMENT' THEN t.amount ELSE 0 END), 0) AS payment_total,
      COALESCE(SUM(CASE t.type WHEN 'CREDIT' THEN t.amount WHEN 'PAYMENT' THEN -t.amount ELSE 0 END), 0) AS balance
    FROM customers c
    LEFT JOIN transactions t ON t.customer_id = c.id
    GROUP BY c.id
    ORDER BY c.name COLLATE NOCASE
  `).all();
}

export function getCustomerBalance(db, name) {
  const customer = db.prepare(`
    SELECT
      c.id,
      c.name,
      COALESCE(SUM(CASE t.type WHEN 'CREDIT' THEN t.amount ELSE 0 END), 0) AS credit_total,
      COALESCE(SUM(CASE t.type WHEN 'PAYMENT' THEN t.amount ELSE 0 END), 0) AS payment_total,
      COALESCE(SUM(CASE t.type WHEN 'CREDIT' THEN t.amount WHEN 'PAYMENT' THEN -t.amount ELSE 0 END), 0) AS balance
    FROM customers c
    LEFT JOIN transactions t ON t.customer_id = c.id
    WHERE c.name = ? COLLATE NOCASE
    GROUP BY c.id
  `).get(String(name));

  if (!customer) return null;
  return customer;
}

export function getTodayKey() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function getTodaySummary(db) {
  const today = getTodayKey();
  const [year, month, day] = today.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, day) - 5.5 * 60 * 60 * 1000).toISOString();
  const end = new Date(Date.parse(start) + 24 * 60 * 60 * 1000).toISOString();

  const totals = db.prepare(`
    SELECT
      COUNT(*) AS entry_count,
      COALESCE(SUM(CASE WHEN type = 'SALE' THEN amount ELSE 0 END), 0) AS sales,
      COALESCE(SUM(CASE WHEN type = 'CREDIT' THEN amount ELSE 0 END), 0) AS credit,
      COALESCE(SUM(CASE WHEN type = 'PAYMENT' THEN amount ELSE 0 END), 0) AS payments,
      COALESCE(SUM(CASE WHEN type = 'EXPENSE' THEN amount ELSE 0 END), 0) AS expenses
    FROM transactions
    WHERE created_at >= ? AND created_at < ?
  `).get(start, end);

  return { date: today, ...totals };
}

export function ledgerIsEmpty(db) {
  const row = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM customers) AS customers,
      (SELECT COUNT(*) FROM transactions) AS transactions
  `).get();
  return row.customers === 0 && row.transactions === 0;
}

export function seedDemoData(db) {
  if (!ledgerIsEmpty(db)) return false;

  const todayStart = Date.parse(`${getTodayKey()}T00:00:00+05:30`);
  const timestamp = (daysAgo, hour) => new Date(todayStart - daysAgo * 86400000 + hour * 3600000).toISOString();

  const seed = db.transaction(() => {
    const insertCustomer = db.prepare('INSERT INTO customers (name) VALUES (?)');
    insertCustomer.run('Ramesh');
    insertCustomer.run('Sunita');
    insertCustomer.run('Imran');

    const entries = [
      { type: 'SALE', item: 'Aloo', quantity: 5, unit: 'kg', amount: 200, raw_text: 'aaj 5 kilo aloo bike 200 rupaye', at: timestamp(0, 10) },
      { type: 'CREDIT', customer: 'Ramesh', amount: 500, raw_text: 'Ramesh ko 500 rupaye udhaar diya', at: timestamp(0, 11) },
      { type: 'PAYMENT', customer: 'Ramesh', amount: 300, raw_text: 'Ramesh ne 300 rupaye diye', at: timestamp(0, 12) },
      { type: 'EXPENSE', item: 'Bijli bill', amount: 1000, raw_text: 'bijli bill 1000 rupaye diya', at: timestamp(0, 13) },
      { type: 'SALE', item: 'Doodh', quantity: 10, unit: 'litre', amount: 600, raw_text: '10 litre doodh bike 600 rupaye', at: timestamp(0, 14) },
      { type: 'CREDIT', customer: 'Sunita', amount: 750, raw_text: 'Sunita ko 750 rupaye udhaar', at: timestamp(1, 10) },
      { type: 'SALE', item: 'Chawal', quantity: 4, unit: 'kg', amount: 480, raw_text: '4 kilo chawal bike 480 rupaye', at: timestamp(1, 12) },
      { type: 'PAYMENT', customer: 'Ramesh', amount: 400, raw_text: 'Ramesh ne 400 rupaye diye', at: timestamp(1, 15) },
      { type: 'CREDIT', customer: 'Ramesh', amount: 1000, raw_text: 'Ramesh ko 1000 rupaye udhaar diya', at: timestamp(2, 11) },
      { type: 'PAYMENT', customer: 'Sunita', amount: 250, raw_text: 'Sunita ne 250 rupaye diye', at: timestamp(0, 15) },
      { type: 'CREDIT', customer: 'Imran', amount: 200, raw_text: 'Imran ko 200 rupaye udhaar diya', at: timestamp(3, 10) },
      { type: 'PAYMENT', customer: 'Imran', amount: 200, raw_text: 'Imran ne 200 rupaye diye', at: timestamp(2, 16) },
      { type: 'SALE', item: 'Kela', quantity: 2, unit: 'dozen', amount: 120, raw_text: '2 dozen kela bike 120 rupaye', at: timestamp(2, 13) },
      { type: 'EXPENSE', item: 'Stock', amount: 2500, raw_text: 'stock ke liye 2500 rupaye kharcha', at: timestamp(3, 14) },
      { type: 'SALE', item: 'Tel', quantity: 3, unit: 'litre', amount: 540, raw_text: '3 litre tel bike 540 rupaye', at: timestamp(4, 10) },
      { type: 'CREDIT', customer: 'Ramesh', amount: 350, raw_text: 'Ramesh ko 350 rupaye udhaar', at: timestamp(4, 12) },
      { type: 'PAYMENT', customer: 'Ramesh', amount: 350, raw_text: 'Ramesh ne 350 rupaye diye', at: timestamp(5, 12) },
      { type: 'SALE', item: 'Namak', quantity: 5, unit: 'packet', amount: 175, raw_text: '5 packet namak bike 175 rupaye', at: timestamp(5, 11) },
      { type: 'SALE', item: 'Pyaaz', quantity: 2, unit: 'kg', amount: 160, raw_text: '2 kilo pyaaz bike 160 rupaye', at: timestamp(6, 10) },
    ];

    for (const entry of entries) createTransaction(db, entry, entry.at);
  });

  seed();
  return true;
}
