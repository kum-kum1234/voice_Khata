import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';

async function withServer(run) {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    app.locals.closeDatabase();
  }
}

async function request(baseUrl, path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const body = await response.json();
  return { response, body };
}

test('health and parse APIs work without configuration or keys', async () => {
  await withServer(async (baseUrl) => {
    const health = await request(baseUrl, '/api/health');
    assert.equal(health.response.status, 200);
    assert.deepEqual(health.body, { ok: true });

    const parsed = await request(baseUrl, '/api/voice/parse', {
      method: 'POST',
      body: JSON.stringify({ text: 'Ramesh ko 500 rupaye udhaar diya' }),
    });
    assert.equal(parsed.response.status, 200);
    assert.equal(parsed.body.intent, 'CREDIT');
    assert.equal(parsed.body.amount, 500);

    const empty = await request(baseUrl, '/api/voice/parse', {
      method: 'POST',
      body: JSON.stringify({ text: '   ' }),
    });
    assert.equal(empty.response.status, 400);
  });
});

test('transaction lifecycle updates balances, history, and summaries', async () => {
  await withServer(async (baseUrl) => {
    for (const transaction of [
      { type: 'SALE', item: 'Aloo', quantity: 5, unit: 'kg', amount: 200, raw_text: '5 kilo aloo bike 200' },
      { type: 'CREDIT', customer: 'Ramesh', amount: 500 },
      { type: 'PAYMENT', customer: 'Ramesh', amount: 300 },
      { type: 'EXPENSE', item: 'Bijli bill', amount: 1000 },
    ]) {
      const saved = await request(baseUrl, '/api/transactions', {
        method: 'POST',
        body: JSON.stringify(transaction),
      });
      assert.equal(saved.response.status, 201);
    }

    const customers = await request(baseUrl, '/api/customers');
    assert.equal(customers.body.customers.length, 1);
    assert.equal(customers.body.customers[0].name, 'Ramesh');
    assert.equal(customers.body.customers[0].balance, 200);

    const balance = await request(baseUrl, `/api/customers/${encodeURIComponent('ramesh')}/balance`);
    assert.equal(balance.response.status, 200);
    assert.equal(balance.body.balance, 200);

    const history = await request(baseUrl, `/api/transactions?customer=${encodeURIComponent('Ramesh')}`);
    assert.equal(history.body.transactions.length, 2);

    const summary = await request(baseUrl, '/api/summary/today');
    assert.equal(summary.body.sales, 200);
    assert.equal(summary.body.credit, 500);
    assert.equal(summary.body.payments, 300);
    assert.equal(summary.body.expenses, 1000);

    const list = await request(baseUrl, '/api/transactions?limit=2');
    assert.equal(list.body.transactions.length, 2);

    const id = list.body.transactions[0].id;
    const removed = await request(baseUrl, `/api/transactions/${id}`, { method: 'DELETE' });
    assert.equal(removed.response.status, 200);
    assert.equal(removed.body.ok, true);

    const missing = await request(baseUrl, '/api/transactions/99999', { method: 'DELETE' });
    assert.equal(missing.response.status, 404);
  });
});

test('rejects invalid transactions without writing them', async () => {
  await withServer(async (baseUrl) => {
    const invalid = await request(baseUrl, '/api/transactions', {
      method: 'POST',
      body: JSON.stringify({ type: 'CREDIT', amount: 500 }),
    });
    assert.equal(invalid.response.status, 400);
    assert.match(invalid.body.error, /customer/i);

    const negative = await request(baseUrl, '/api/transactions', {
      method: 'POST',
      body: JSON.stringify({ type: 'SALE', amount: -10 }),
    });
    assert.equal(negative.response.status, 400);

    const list = await request(baseUrl, '/api/transactions');
    assert.equal(list.body.transactions.length, 0);
  });
});

test('demo data is available only for an empty ledger', async () => {
  await withServer(async (baseUrl) => {
    const seeded = await request(baseUrl, '/api/demo/seed', { method: 'POST', body: '{}' });
    assert.equal(seeded.response.status, 201);

    const customers = await request(baseUrl, '/api/customers');
    assert.equal(customers.body.customers.length, 3);
    assert.equal(customers.body.customers.find((customer) => customer.name === 'Ramesh').balance, 800);
    assert.equal(customers.body.customers.find((customer) => customer.name === 'Sunita').balance, 500);

    const repeated = await request(baseUrl, '/api/demo/seed', { method: 'POST', body: '{}' });
    assert.equal(repeated.response.status, 409);
  });
});
