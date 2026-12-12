# DERMISTRY
**Your Skin. Your Science. Your Smarter Choice.**

React + TypeScript + Tailwind frontend, Node.js backend, SQLite (default) or PostgreSQL/Supabase.

## Run it in VS Code
1. Install **Node.js 22.13 or newer** (https://nodejs.org). Check with `node -v`.
2. Extract the ZIP, then in VS Code choose **File → Open Folder** and pick `dermistry`.
3. Open **Terminal → New Terminal** and run:

       npm install
       cp .env.example .env        # Windows PowerShell: copy .env.example .env
       npm run dev

4. Open http://localhost:3000 and create an account. No API keys are needed for this.

Refresh the browser after editing frontend files. An "ExperimentalWarning: SQLite" message is harmless.

## Production
    npm install
    npm run build
    npm start

Set `NODE_ENV=production`, `APP_URL=https://your-domain`, `SEED_DEMO_DATA=false`, and put it behind an
HTTPS reverse proxy. Run from the project folder. It needs an always-on server (not serverless),
because reminders are checked every minute. Run a single instance.

Vercel is configured to publish `dist/web` as a static frontend. It does not run the Node backend,
so API-dependent features, persistence, reminders, and feed refreshes will not work there. Use an
always-on Node host for the complete application.

## Test
    npm test            # 18 API and unit tests, in-memory SQLite
    npm run typecheck
To test against PostgreSQL, set `TEST_DATABASE_URL` to a **disposable** database (its users are deleted).

## Services and keys you may configure
| What | Setting in `.env` | Cost | Without it |
|---|---|---|---|
| AI model | `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL` | **Paid** for hosted APIs | Guide mode (rule-based) |
| PostgreSQL / Supabase | `DATABASE_URL`, `DATABASE_SSL` | Free tiers may exist | SQLite file in `data/` |
| Web push | `VAPID_*` (`npm run vapid`) | Free | Reminders only while a tab is open |
| Product data | `FEED_URL_*`, `FEED_TOKEN_*` | Depends on partner | Mock and user-entered data |

**Anthropic:** `LLM_PROVIDER=anthropic`, `LLM_API_KEY=...` (model defaults to `claude-haiku-5-5`).
**OpenAI:** `LLM_PROVIDER=openai`, `LLM_API_KEY=...`, `LLM_MODEL=<model name>`.
**Free, local (Ollama):** `LLM_PROVIDER=openai`, `LLM_BASE_URL=http://localhost:11434/v1`, `LLM_MODEL=<installed model>`.
Restart the server after editing `.env`.

**Supabase:** copy the connection string from your project into `DATABASE_URL` and set `DATABASE_SSL=true`.
Tables are created on start with row-level security on, so Supabase's public API cannot read them.
If the TLS certificate is rejected, add Supabase's CA with `NODE_EXTRA_CA_CERTS=/path/to/ca.crt`.
Supabase Auth is not used; authentication is built into this server.

## Reminders
Defaults are 08:00 (routine) and 22:00 (check-in), per user time zone. With no entry by the check-in
time, the day shows as **not logged**; you can still add an entry later. Products are never marked
applied automatically. Change times under Settings, then press **Enable notifications**.
The server must be running; phones (iOS especially) may require HTTPS and adding the site to the home screen.

## Data honesty
All built-in products, prices and links are **mock** and labelled. Ingredient entries are editorial
summaries, not clinically reviewed. Feed format: [docs/PRODUCT_FEEDS.md](docs/PRODUCT_FEEDS.md).
Feature status: [docs/STATUS.md](docs/STATUS.md).

## Layout
    server/    index, app (HTTP), auth, db/ (schema.sql), routes/, services/, data/
    web/       index.html, public/, src/ (App, pages/, lib/, styles.css)
    scripts/   build, dev, vapid, import-products
    tests/     app.test.ts
    docs/
