# VINXA — AI Meeting Intelligence & Memory Layer

VINXA is an AI-powered conversation intelligence platform built with Next.js App Router, TypeScript, Tailwind CSS, Prisma, Supabase (PostgreSQL + `pgvector` + Auth + Storage), Deepgram (live streaming STT + diarization), and Google Gemini (structured extraction, RAG, and embeddings).

## Phase 0 Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   - `DATABASE_URL` and `DIRECT_URL` (Supabase PostgreSQL connection strings)
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `STT_API_KEY` (Deepgram API key)
   - `LLM_API_KEY` (Google Gemini API key; also used for `gemini-embedding-001` if `EMBEDDING_API_KEY` is omitted)

3. **Initialize database schema, `pgvector`, and Row Level Security**
   ```bash
   npx prisma generate
   npx prisma db push
   ```
   Then run `prisma/sql/001_enable_pgvector_and_rls.sql` in the Supabase SQL Editor to enable `pgvector`, create the HNSW vector index on `Chunk`, enable RLS policies, and create the private `vinxa-audio` bucket.

4. **Verify readiness**
   Start the dev server and inspect `/api/health` (or `/api/health?probe=providers` to verify live Deepgram & Gemini credentials):
   ```bash
   npm run dev
   ```

## Meeting and chat search

Search and the chatbot use the same user-scoped retrieval. PostgreSQL full-text
search finds saved transcript segments (including live sessions) and prior chat
messages; pgvector retrieves related processed meeting excerpts, decisions, and
action items. Apply [the search indexes](./prisma/sql/002_memory_search.sql)
after database setup for faster keyword lookup. No content backfill is required.
Use **Chats only** to search messages without calling the embedding provider.
Meeting citations jump to the transcript; chat citations show the quoted message.

Run `npm run test:rag` with a configured database to verify retrieval against
synthetic records. Set `TEST_LIVE_RAG=1` to also verify answers and citations
with the configured Gemini model (two test questions).
