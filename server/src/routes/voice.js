import { Router } from 'express';
import { getCustomerNames } from '../db.js';
import { parseText } from '../parser/index.js';

const router = Router();

router.post('/parse', (request, response) => {
  const text = typeof request.body?.text === 'string' ? request.body.text.trim() : '';
  if (!text) {
    return response.status(400).json({ error: 'Please say or type a sentence.' });
  }
  if (text.length > 1000) {
    return response.status(400).json({ error: 'Please keep the sentence under 1000 characters.' });
  }

  const result = parseText(text, { customers: getCustomerNames(request.app.locals.db) });
  response.json(result);
});

export default router;
