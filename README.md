# Voice Khata

A voice-first digital ledger for Indian small shopkeepers. Speak in Hindi, Hinglish, Devanagari, or English to record sales, udhaar, payments, and expenses, then ask for balances or daily sales.

The app runs completely without paid services or API keys. Its built-in rule-based parser handles the supported sentence patterns locally.

## Features

- Large microphone button with live speech transcript and spoken replies
- Hindi (`hi-IN`) and English (`en-IN`) recognition modes
- Typed fallback for unsupported browsers or recognition mistakes
- Editable confirmation card before an entry is saved
- SALE, CREDIT, PAYMENT, and EXPENSE entries
- Immediate spoken answers for customer balance and daily sales
- Today’s sales, credit, payments, and expense summary
- Recent entries with undo and customer balance/history views
- Hidden demo-data control for presentations
- SQLite persistence with no database server to configure
- Responsive, high-contrast, mobile-first interface

Optional paid-AI parsing and live-deployment setup are intentionally not included. There are no secrets or external API keys to configure.

## Quick start with Docker

Requirements: Docker Desktop with Docker Compose.

```bash
docker compose up --build
```

Open **http://localhost:3001**.

The SQLite database is persisted in `./data/khata.db`. To stop the app:

```bash
docker compose down
```

Your ledger remains on disk. No environment file is required.

## Run without Docker

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm run dev
```

- Client: http://localhost:5173
- API: http://localhost:3001

For a production-style local run:

```bash
npm run build
npm start
```

Open **http://localhost:3001**. On Windows PowerShell, run each command on its own line; do not use `&&`.

### Environment

Copy `.env.example` to `.env` only if you need to override defaults:

```bash
cp .env.example .env
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | HTTP server port |
| `DB_PATH` | `./data/khata.db` | SQLite database location |

The server creates the database directory automatically. `.env` and database files are ignored by Git.

## How voice works

1. The browser’s Web Speech API converts speech to text.
2. The client sends the transcript to `POST /api/voice/parse`.
3. The server normalizes digits and Hindi number words, detects intent, extracts amount/customer/item/quantity, and fuzzy-corrects known customer names.
4. Transaction intents show an editable confirmation card. Queries are answered immediately.
5. Confirmed transactions are stored in SQLite and the dashboard refreshes.

Speech recognition and synthesis use browser-provided services. Recognition generally requires Chrome or Edge and an internet connection. Microphone access is allowed only on HTTPS or localhost. The parser and typed-input workflow do not require a speech service.

### Browser notes

- Recommended: Chrome or Edge on Android, Windows, macOS, or Linux.
- Allow microphone permission when prompted.
- Use `hi-IN` for Hindi/Hinglish and `en-IN` for English recognition.
- If recognition returns Devanagari, the parser supports it directly.
- If no Hindi system voice is installed, spoken output falls back to an available English voice.
- Firefox, Safari, and unsupported browsers can still use the typed fallback and ledger APIs.
- Phone testing over plain `http://192.168.x.x` will not permit microphone access. Use localhost or an HTTPS tunnel.

## Example commands

| Say or type | Result |
| --- | --- |
| `Aaj 5 kilo aloo bike 200 rupaye` | SALE: aloo, 5 kg, ₹200 |
| `Ramesh ko 500 rupaye udhaar diya` | CREDIT: Ramesh, ₹500 |
| `Ramesh ne 300 rupaye diye` | PAYMENT: Ramesh, ₹300 |
| `Sunita ko do sau rupaye udhaar` | CREDIT: Sunita, ₹200 |
| `Bijli bill 1000 rupaye diya` | EXPENSE: ₹1000 |
| `Ramesh ka kitna baaki hai?` | Speaks Ramesh’s balance |
| `Aaj ki bikri kitni hui?` | Speaks today’s sales |

After a confirmation card appears, say **“haan”**, **“save”**, or tap **Save**.

## Data model

- `customers`: case-insensitive unique name and creation timestamp.
- `transactions`: type, optional customer, item, quantity, unit, amount, original text, and timestamp.
- Customer balance: `sum(CREDIT) - sum(PAYMENT)`.
- Daily summary uses the Asia/Kolkata calendar day.

SALE represents a completed/cash sale. Credit sales are recorded as CREDIT so they affect customer balances.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/voice/parse` | Parse text without saving |
| `POST` | `/api/transactions` | Save a confirmed transaction |
| `GET` | `/api/transactions?limit=50` | List recent entries |
| `GET` | `/api/transactions?customer=Ramesh` | Customer entry history |
| `DELETE` | `/api/transactions/:id` | Undo an entry |
| `GET` | `/api/customers` | Customers with balances |
| `GET` | `/api/customers/:name/balance` | One customer’s balance |
| `GET` | `/api/summary/today` | Today’s totals |
| `POST` | `/api/demo/seed` | Load sample data into an empty ledger |

Example parse request:

```bash
curl -X POST http://localhost:3001/api/voice/parse \
  -H "Content-Type: application/json" \
  -d '{"text":"Ramesh ko 500 rupaye udhaar diya"}'
```

## Tests and build

```bash
npm test
npm run build
```

The test suite covers all seven required parser examples, Devanagari input, compound Hindi numbers, fuzzy customer matching, invalid input, transaction lifecycle, balances, summaries, undo, and demo seeding.

## Project structure

```text
voice-khata/
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/useSpeech.js
│   │   ├── App.jsx
│   │   ├── api.js
│   │   └── styles.css
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── parser/
│   │   ├── routes/
│   │   ├── app.js
│   │   └── db.js
│   └── tests/
├── docs/
│   ├── pitch-deck.pdf
│   ├── pitch-deck.html
│   └── demo-script.md
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── package.json
```

## Demo data

Open the settings menu in the top-right corner and choose **Load demo data**. This adds Ramesh, Sunita, and Imran with a week of transactions. It is allowed only when the ledger is empty and never replaces real entries.

Suggested demo flow:

1. Say `Aaj 5 kilo aloo bike 200 rupaye`, then save.
2. Say `Ramesh ko 500 rupaye udhaar diya`, then save.
3. Say `Ramesh ne 300 rupaye diye`, then save.
4. Ask `Ramesh ka kitna baaki hai?`.
5. Ask `Aaj ki bikri kitni hui?`.
6. Show Customers, open Ramesh’s history, and demonstrate Undo.

## Limitations

- Rule-based parsing supports common phrases, not every possible sentence.
- Speech recognition accuracy depends on the browser, microphone, accent, and network.
- Customer fuzzy matching is limited to small spelling differences.
- The app stores one local ledger; it has no authentication, cloud sync, or multi-shop accounts.
- Deleting an entry does not delete its customer record.
- The daily summary follows India Standard Time.

## Roadmap

- More regional languages and better code-mixed speech handling
- Offline speech recognition with Whisper or Vosk
- WhatsApp/SMS reminders for pending udhaar
- Daily and weekly spoken reports
- Inventory and low-stock voice alerts
- PDF/Excel exports for loan applications
- Multi-shop and staff accounts with secure cloud sync

## Submission assets

- [Pitch deck PDF](docs/pitch-deck.pdf) — eight slides covering the problem, users, solution, architecture, dependencies, launch plan, and impact.
- [Editable pitch deck source](docs/pitch-deck.html) — browser-ready source used to generate the PDF.
- [Three-minute demo script](docs/demo-script.md) — timed walkthrough, fallback lines, and recording checklist.

The demo video still needs to be recorded and uploaded to YouTube as Public or Unlisted.

## Submission checklist

- [ ] Repository is public and contains no `.env`, keys, database, or `node_modules`
- [ ] `npm test` passes
- [ ] `npm run build` passes
- [ ] `docker compose up --build` works on a clean clone with no keys
- [ ] Demo is 3 minutes or less and shows speech, save, balance query, and spoken answer
- [ ] Pitch deck covers problem, users, dependencies, and launch plan
- [ ] Optional live link uses HTTPS and has been opened once before submission
