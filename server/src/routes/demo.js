import { Router } from 'express';
import { ledgerIsEmpty, seedDemoData } from '../db.js';

const router = Router();

router.post('/seed', (request, response) => {
  const db = request.app.locals.db;
  if (!ledgerIsEmpty(db)) {
    return response.status(409).json({
      error: 'Demo data can only be loaded into an empty ledger. Existing entries were not changed.',
    });
  }
  seedDemoData(db);
  response.status(201).json({ ok: true, message: 'Demo data loaded.' });
});

export default router;
