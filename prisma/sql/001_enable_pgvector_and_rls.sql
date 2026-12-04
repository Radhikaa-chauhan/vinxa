-- Run this in Supabase SQL Editor after pushing the Prisma schema (`npx prisma db push`).
-- 1. Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. HNSW cosine index for fast semantic search on Chunk embeddings
CREATE INDEX IF NOT EXISTS "Chunk_embedding_hnsw_idx"
  ON "Chunk" USING hnsw ("embedding" vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- 3. Enable Row Level Security (RLS) on all user-owned tables
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Speaker" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TranscriptSegment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Summary" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Decision" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ActionItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Topic" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Chunk" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConsentLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChatMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProcessingJob" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ThinkNCollabConnection" ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies: users can only access their own records
CREATE POLICY "Users own profile" ON "User"
  FOR ALL USING (auth.uid() = id);

CREATE POLICY "Users own sessions" ON "Session"
  FOR ALL USING (auth.uid() = "userId");

CREATE POLICY "Users own speakers" ON "Speaker"
  FOR ALL USING (
    EXISTS (SELECT 1 FROM "Session" s WHERE s.id = "sessionId" AND s."userId" = auth.uid())
  );

CREATE POLICY "Users own segments" ON "TranscriptSegment"
  FOR ALL USING (
    EXISTS (SELECT 1 FROM "Session" s WHERE s.id = "sessionId" AND s."userId" = auth.uid())
  );

CREATE POLICY "Users own summaries" ON "Summary"
  FOR ALL USING (
    EXISTS (SELECT 1 FROM "Session" s WHERE s.id = "sessionId" AND s."userId" = auth.uid())
  );

CREATE POLICY "Users own decisions" ON "Decision"
  FOR ALL USING (
    EXISTS (SELECT 1 FROM "Session" s WHERE s.id = "sessionId" AND s."userId" = auth.uid())
  );

CREATE POLICY "Users own action items" ON "ActionItem"
  FOR ALL USING (
    EXISTS (SELECT 1 FROM "Session" s WHERE s.id = "sessionId" AND s."userId" = auth.uid())
  );

CREATE POLICY "Users own topics" ON "Topic"
  FOR ALL USING (
    EXISTS (SELECT 1 FROM "Session" s WHERE s.id = "sessionId" AND s."userId" = auth.uid())
  );

CREATE POLICY "Users own chunks" ON "Chunk"
  FOR ALL USING (auth.uid() = "userId");

CREATE POLICY "Users own consent logs" ON "ConsentLog"
  FOR ALL USING (auth.uid() = "userId");

CREATE POLICY "Users own chat messages" ON "ChatMessage"
  FOR ALL USING (auth.uid() = "userId");

CREATE POLICY "Users own processing jobs" ON "ProcessingJob"
  FOR ALL USING (auth.uid() = "userId");

CREATE POLICY "Users own ThinkNCollab connection" ON "ThinkNCollabConnection"
  FOR ALL USING (auth.uid() = "userId");

-- 5. Sync new Supabase Auth users into public."User" automatically
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public."User" (id, email, name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. Private audio storage bucket (run once if bucket does not exist)
INSERT INTO storage.buckets (id, name, public)
VALUES ('vinxa-audio', 'vinxa-audio', false)
ON CONFLICT (id) DO NOTHING;
