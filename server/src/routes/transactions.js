import { Router } from 'express';
import { createTransaction, deleteTransaction, listTransactions } from '../db.js';

const router = Router();

router.post('/', (request, response) => {
  const transaction = createTransaction(request.app.locals.db, request.body || {});
  response.status(201).json(transaction);
});

router.get('/', (request, response) => {
  const transactions = listTransactions(request.app.locals.db, {
    limit: request.query.limit,
    customer: request.query.customer,
  });
  response.json({ transactions });
});

router.delete('/:id', (request, response) => {
  const id = Number(request.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return response.status(400).json({ error: 'Invalid transaction id.' });
  }
  const deleted = deleteTransaction(request.app.locals.db, id);
  if (!deleted) return response.status(404).json({ error: 'Entry not found.' });
  response.json({ ok: true, id });
});

export default router;
