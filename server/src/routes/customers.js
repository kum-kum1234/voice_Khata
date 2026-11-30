import { Router } from 'express';
import { getCustomerBalance, listCustomers } from '../db.js';

const router = Router();

router.get('/', (_request, response) => {
  response.json({ customers: listCustomers(response.req.app.locals.db) });
});

router.get('/:name/balance', (request, response) => {
  const name = String(request.params.name || '').trim();
  if (!name) return response.status(400).json({ error: 'Customer name is required.' });
  const customer = getCustomerBalance(request.app.locals.db, name);
  if (!customer) return response.status(404).json({ error: 'Customer not found.' });
  response.json(customer);
});

export default router;
