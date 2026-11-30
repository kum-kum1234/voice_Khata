async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || 'Could not connect to Voice Khata. Please try again.');
  }
  return body;
}

export const api = {
  parse: (text) => request('/api/voice/parse', {
    method: 'POST',
    body: JSON.stringify({ text }),
  }),
  transactions: ({ limit = 50, customer } = {}) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (customer) params.set('customer', customer);
    return request(`/api/transactions?${params}`);
  },
  saveTransaction: (transaction) => request('/api/transactions', {
    method: 'POST',
    body: JSON.stringify(transaction),
  }),
  deleteTransaction: (id) => request(`/api/transactions/${id}`, { method: 'DELETE' }),
  customers: () => request('/api/customers'),
  balance: (name) => request(`/api/customers/${encodeURIComponent(name)}/balance`),
  today: () => request('/api/summary/today'),
  seedDemo: () => request('/api/demo/seed', { method: 'POST', body: '{}' }),
};
