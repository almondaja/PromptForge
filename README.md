# PromptForge

Craft better prompts. Discover better answers.

PromptForge is a Next.js App Router playground for writing, versioning, running, comparing, and evaluating AI prompts. It uses real provider responses and stores measured metrics; it does not simulate successful AI runs.

## Features

- Three-panel playground with streaming SSE responses, stop/clear, variables, token estimates, prompt tools, and manual response scoring.
- Prompt library with folders, tags, favorites, search, duplication, and immutable version history.
- Concurrent 2–4 model comparison with measured duration, provider usage, output length, and line-difference highlighting.
- Experiment history, reopen, JSON/CSV export, and database-backed dashboard statistics.
- OpenAI, OpenAI-compatible gateways, Anthropic, and Google Gemini adapters.
- Responsive navigation and dark/light themes.

## Run locally

Requirements: Node.js 20+ and PostgreSQL.

```bash
npm install
cp .env.example .env
# Edit .env with your DATABASE_URL and provider credentials.
npx prisma db push
npm run db:seed
npm run dev
```

Open http://localhost:3000. The seed creates only the single-user settings record; it does not create fake prompts, responses, or analytics.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (Neon or another provider). |
| `SEED_EMAIL` | Email for the optional single-user MVP identity. |
| `ENCRYPTION_KEY` | Secret used to derive the AES-256-GCM key. Required in production. |
| `OPENAI_API_KEY` | Optional OpenAI server-side credential. |
| `ANTHROPIC_API_KEY` | Optional Anthropic server-side credential. |
| `GEMINI_API_KEY` | Optional Google Gemini server-side credential. |
| `OPENAI_BASE_URL` | OpenAI or compatible gateway base URL; defaults to `https://api.openai.com/v1`. |
| `ANTHROPIC_BASE_URL` | Anthropic base URL; defaults to `https://api.anthropic.com`. |
| `GEMINI_BASE_URL` | Gemini base URL; defaults to `https://generativelanguage.googleapis.com/v1beta`. |
| `LLM_TIMEOUT_MS` | Generation/compare timeout; defaults to `120000`. |

Generate a production encryption secret with `openssl rand -hex 32` (or an equivalent secret manager). Never commit `.env` files.

## Providers and API keys

Open `/settings` → **Add provider** to configure a provider name, kind, base URL, model ID, and API key. Custom OpenAI-compatible gateways are supported. Keys are encrypted server-side with AES-256-GCM and are never returned by API responses. Environment-variable providers work without storing a key in the database.

Provider failures are returned to the UI with HTTP status and a sanitized error summary. No response is fabricated when a provider is unavailable.

## Keyboard shortcuts

- `Ctrl/Cmd + Enter`: run the current prompt.
- `Ctrl/Cmd + S`: save the current prompt.
- `Ctrl/Cmd + Shift + N`: start a new experiment in the playground.
- `Escape`: close the save-prompt dialog.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

Tests cover heuristic analysis, token estimates, encryption round trips, SSE parsing, timeout behavior, the Gemini adapter fallback, and API validation/analyzer/token integration. The production build runs Prisma generation and Next.js validation.

## Vercel deployment

1. Create a Vercel project from this directory and connect PostgreSQL (for example, Neon).
2. Add all required environment variables in Vercel, especially `DATABASE_URL` and a strong `ENCRYPTION_KEY`.
3. Apply the schema with `npx prisma db push` using the production database URL.
4. Deploy. The build script runs `prisma generate && next build`.
5. Optionally run `npm run db:seed` once to initialize the single-user settings record.

## MVP limits

- Authentication is intentionally optional for the single-user MVP. Add real authentication/authorization before exposing data to multiple users.
- Rate limiting is in-memory per server instance; use an external store for multi-instance production deployments.
- Analyzer/optimizer results are labeled heuristic, not AI-verified evaluations. Manual response scores last only for the current session. Pricing is not configured, so cost is shown as unavailable rather than invented.
