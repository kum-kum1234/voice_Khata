import { Router } from 'express';
import { getTodaySummary } from '../db.js';

const router = Router();

router.get('/today', (_request, response) => {
  response.json(getTodaySummary(response.req.app.locals.db));
});

export default router;
