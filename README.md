# PromptForge

Prompt engineering & evaluation playground: test, compare and evaluate AI prompts across providers.

## Run locally

```bash
npm install
cp .env.example .env
npm run db:push
npm run db:seed
npm run dev
```

Open http://localhost:3000.

## Add a provider from the web

Go to `/settings` → **Add provider** → fill **Base URL** and **API key**.

- Works with OpenAI, OpenAI-compatible gateways, Anthropic and Google Gemini.
- Keys are encrypted with AES-256-GCM server-side and never returned to the browser.
- Set `ENCRYPTION_KEY` in production; the dev fallback is insecure.
- Keys can also come from `.env` (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`).

## Deploy notes

SQLite (`prisma/dev.db`) does not persist on serverless hosts such as Vercel.
Use a hosted database (e.g. Neon Postgres or Turso/libSQL) and set `DATABASE_URL`,
`ENCRYPTION_KEY`, and run `npm run db:push` against it.
