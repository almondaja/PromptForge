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

Deployed on Vercel with a Neon Postgres database:

- `DATABASE_URL` comes from the Neon integration.
- Set `ENCRYPTION_KEY` in the Vercel project (required to decrypt stored provider keys).
- Apply the schema with `npx prisma db push`, then `npm run db:seed`.
