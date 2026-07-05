# Endpaper — a conversational book recommendation assistant

A monorepo with two apps:

- **`apps/api`** — Express + TypeScript backend. Runs a Gemini-powered agent equipped
  with a `search_books` tool that calls the Google Books API, so recommendations are
  grounded in real, current book data instead of the model's memory.
- **`apps/web`** — Next.js + TypeScript frontend. A chat interface with a "shelf"
  sidebar that displays recommended books as clickable book spines.

## 1. Prerequisites

- Node.js 18.18+ (needed for global `fetch` and for Next.js 14)
- A free Gemini API key: https://aistudio.google.com/apikey (no credit card required;
  the free tier gives a generous daily quota on `gemini-2.5-flash`)
- Optional: a Google Books API key for a higher rate limit:
  https://console.cloud.google.com/apis/credentials (enable the "Books API"). It works
  without a key too, just with tighter rate limits.

## 2. Install

From the repo root (this uses npm workspaces, so one install covers both apps):

```bash
npm install
```

## 3. Configure environment variables

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Then open `apps/api/.env` and fill in:

`apps/web/.env.local` already points at `http://localhost:4000` by default, which
matches the API's default port.

## 4. Run it

In two terminals:

```bash
npm run dev:api     # starts the Express API on http://localhost:4000
npm run dev:web      # starts the Next.js app on http://localhost:3000
```

Open http://localhost:3000 and start chatting — try something like "I want a cozy
mystery set in a small town" or "something like Project Hail Mary but more emotional".

## How the agent works

`apps/api/src/agent/agent.ts` runs a small tool-calling loop using Google's
`@google/genai` SDK against `gemini-2.5-flash` (configurable via `GEMINI_MODEL`):

1. Your message goes to Gemini along with one function declaration, `search_books`.
2. If Gemini decides it needs real data (which it should for basically any
   recommendation request), it returns a function call with a query.
3. `apps/api/src/agent/tools/searchBooks.ts` executes that against the Google Books API
   and returns a compact, normalized summary back to Gemini as a function response.
4. Gemini writes a final reply grounded in those real results. The full book metadata
   (covers, ratings, links) comes back to the frontend separately and renders as spines
   on the shelf.

It currently allows up to 3 function-call rounds per message in case Gemini wants to
refine its search, then returns whatever it has.

## Roadmap: Phase 2 (RAG over reading history)

The plan for personalization, when you're ready:

1. Add Postgres with the `pgvector` extension (Prisma is a natural fit here alongside
   the existing TypeScript stack).
2. Add tables for users and their reading history (title, rating, notes, timestamp).
3. Embed book descriptions/reviews (Voyage AI or OpenAI embeddings) and store vectors
   alongside your own curated book entries.
4. Add two more tools to the agent: `get_user_history(userId)` and a vector similarity
   search tool over your curated catalog.
5. Update the system instruction so Gemini weighs a user's history alongside fresh
   external search results when ranking recommendations, and asks it to explain *why*
   each book fits the person's taste, not just the current request.

None of the Phase 1 code needs to change structurally for this — it's additive: more
tools, a richer system prompt, and a persistence layer behind the existing agent loop.

## Notes

- `npm audit` will flag some advisories in `next@14.2.x` related to server-hosted
  deployments (image optimizer, middleware edge cases). None are exploitable in local
  dev, but before deploying this publicly, upgrade Next.js and re-check `npm audit`.
- The chat is currently single-turn (each message is a fresh agent call with no memory
  of prior turns). Multi-turn conversation history is a straightforward next step —
  keep an array of past `messages` per session and pass it into `runAgent`.
- Gemini's free tier (~1,500 requests/day on Flash) is generous for solo development,
  but the agent's tool-call loop can burn through it faster than expected if it retries
  searches often. Keep an eye on usage in AI Studio during testing.