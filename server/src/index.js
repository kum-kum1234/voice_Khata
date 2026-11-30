import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createApp } from './app.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(projectRoot, '.env') });

const port = Number(process.env.PORT || 3001);
const dbPath = process.env.DB_PATH
  ? path.resolve(projectRoot, process.env.DB_PATH)
  : path.join(projectRoot, 'data/khata.db');
const app = createApp({ dbPath });
const server = app.listen(port, () => {
  console.log(`Voice Khata is running at http://localhost:${port}`);
});

function shutdown(signal) {
  console.log(`\n${signal} received. Closing Voice Khata.`);
  server.close(() => {
    app.locals.closeDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
