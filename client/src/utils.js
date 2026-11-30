const moneyFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
});

export function formatMoney(value) {
  return moneyFormatter.format(Number(value) || 0);
}

export function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(isToday ? {} : { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export const INTENT_LABELS = {
  SALE: 'Sale / Bikri',
  CREDIT: 'Udhaar diya',
  PAYMENT: 'Payment aaya',
  EXPENSE: 'Kharcha',
};

export function entryTitle(transaction) {
  if (transaction.customer) return transaction.customer;
  if (transaction.item) return transaction.item;
  return INTENT_LABELS[transaction.type] || 'Entry';
}
