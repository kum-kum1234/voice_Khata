# Project: Voice Khata

Voice-first ledger for Indian small shopkeepers. Supports Hindi, Hinglish, Devanagari, and English.

## Hard rules

- The app must run with zero API keys. Parsing uses the built-in rule-based parser only.
- Never commit secrets, `.env`, SQLite database files, dependencies, or build output.
- `docker compose up --build` must start the complete application.
- Stack: React + Vite client, Node 20 + Express server, SQLite through `better-sqlite3`.
- Express serves the built client in production; Vite proxies `/api` during development.
- Keep the interface mobile-first with large tap targets, high contrast, and minimal text.
- Speech input uses Web Speech API with `hi-IN` and `en-IN`; spoken output uses `speechSynthesis`.
- Typed input must remain available when speech recognition is unsupported.
- Customer balance is CREDIT total minus PAYMENT total.
- Preserve the required SALE, CREDIT, PAYMENT, QUERY_BALANCE, and QUERY_SALES flows.
- Run parser and API tests after backend changes; run the client build after frontend changes.

## Commands

- `npm run dev` — start server and client together.
- `npm test` — run parser and API tests.
- `npm run build` — create the production client build.
- `npm start` — serve the API and built client on port 3001.
- `docker compose up --build` — run the full app with persistent SQLite storage.
