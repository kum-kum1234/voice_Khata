import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { openDatabase } from './db.js';
import voiceRoutes from './routes/voice.js';
import transactionRoutes from './routes/transactions.js';
import customerRoutes from './routes/customers.js';
import summaryRoutes from './routes/summary.js';
import demoRoutes from './routes/demo.js';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const clientBuild = path.resolve(currentDirectory, '../../client/dist');

export function createApp({ dbPath = ':memory:' } = {}) {
  const app = express();
  const db = openDatabase(dbPath);
  app.locals.db = db;
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_request, response) => {
    response.json({ ok: true });
  });
  app.use('/api/voice', voiceRoutes);
  app.use('/api/transactions', transactionRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/summary', summaryRoutes);
  app.use('/api/demo', demoRoutes);

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'API route not found.' });
  });

  if (fs.existsSync(clientBuild)) {
    app.use(express.static(clientBuild));
    app.get('*', (_request, response) => {
      response.sendFile(path.join(clientBuild, 'index.html'));
    });
  }

  app.use((error, _request, response, _next) => {
    const isBadJson = error instanceof SyntaxError && error.type === 'entity.parse.failed';
    const status = error.status || (isBadJson ? 400 : 500);
    if (status === 500) console.error(error);
    response.status(status).json({ error: status === 500 ? 'Something went wrong.' : error.message });
  });

  app.locals.closeDatabase = () => db.close();
  return app;
}
