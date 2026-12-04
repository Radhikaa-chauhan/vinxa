import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Prisma, PrismaClient } from "@prisma/client";
import { createJiti } from "jiti";

// Run with node --env-file=.env --test tests/memory-search.test.mjs.
// CTEs shadow application tables; no user records are read or written.
test("search and RAG respect source, owner, session and evidence", async (t) => {
  const url = new URL(process.env.DATABASE_URL);
  if (url.port === "6543") url.searchParams.set("pgbouncer", "true");
  const db = new PrismaClient({ datasourceUrl: url.toString() });
  t.after(() => db.$disconnect());
  process.env.EMBEDDING_PROVIDER = "mock";
  const userId = "00000000-0000-4000-8000-000000000001";
  const other = "00000000-0000-4000-8000-000000000002";
  const fixture = Prisma.sql`WITH
    "Session"(id,title,type,"startedAt","userId") AS (VALUES
      ('a','Test meeting','OTHER'::"SessionType",now(),${userId}::uuid),
      ('c','Empty meeting','OTHER'::"SessionType",now(),${userId}::uuid),
      ('b','Private','OTHER'::"SessionType",now(),${other}::uuid)),
    "TranscriptSegment"(id,text,"sessionId","speakerId","startMs","endMs",seq) AS (VALUES
      ('seg1','The cobalt rehearsal starts on Friday.','a','sp',100,500,0),
      ('seg2','The team will bring the launch checklist.','a','sp',600,900,1),
      ('hidden','cobalt private','b','sp',0,1,0)),
    "Speaker"(id,"displayName") AS (VALUES ('sp','Test speaker')),
    "ChatMessage"(id,content,role,"sessionId","userId","createdAt") AS (VALUES
      ('chat1','I named my bicycle Tangerine.','USER',null::text,${userId}::uuid,now()),
      ('hidden','Tangerine classified','USER','b',${other}::uuid,now())),
    "Chunk" AS (SELECT * FROM public."Chunk" WHERE false) `;
  const written = [];
  globalThis.prisma = {
    $queryRaw: (first, ...args) => db.$queryRaw(Prisma.sql`${fixture}${
      Array.isArray(first) ? Prisma.sql(first, ...args) : first
    }`),
    session: {
      findFirst: async ({ where }) =>
        where.id === "c"
          ? { title: "Empty meeting", _count: { segments: 0 } }
          : null,
    },
    chatMessage: { findMany: async () => [], create: ({ data }) => data },
    $transaction: async (items) => written.push(...items),
  };
  const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../", import.meta.url)) } });
  const { searchMemory } = load("../lib/db/memory-search.ts");
  const { answerWithMeetingRag } = load("../lib/ai/rag.ts");
  const query = "When is the cobalt rehearsal?";
  const hits = await searchMemory({ userId, query });
  assert.deepEqual(hits.map(h => h.id), ["seg1"]);
  assert.equal(hits[0].startMs, 100);
  assert.deepEqual(await searchMemory({ userId, query, speaker: "Other" }), []);
  const broad = await searchMemory({
    userId,
    query: "What was discussed in this session?",
    sessionId: "a",
    source: "meetings",
    includeSessionTranscriptFallback: true,
  });
  assert.deepEqual(broad.map(h => h.id), ["seg1", "seg2"]);
  const chats = await searchMemory({ userId, query: "Tangerine", source: "chats" });
  assert.deepEqual(chats.map(h => h.id), ["chat1"]);
  assert.deepEqual(await searchMemory({ userId, query: "Tangerine", sessionId: "a" }), []);
  const absent = await answerWithMeetingRag({ userId, question: "Zzyzx" });
  assert.deepEqual(absent.citations, []);
  assert.equal(absent.foundInMeetings, false);
  assert.equal(written.length, 2);
  const empty = await answerWithMeetingRag({
    userId,
    sessionId: "c",
    question: "Can you summarize this session?",
  });
  assert.match(empty.answer, /no saved transcript/i);
  assert.deepEqual(empty.citations, []);

  await t.test("live model answers from synthetic transcript evidence", {
    skip: process.env.TEST_LIVE_RAG !== "1",
  }, async () => {
    const specific = await answerWithMeetingRag({ userId, question: query });
    assert.match(specific.answer, /friday/i);
    assert.ok(specific.citations.some(c => c.chunkId === "seg1"));

    const summary = await answerWithMeetingRag({
      userId,
      sessionId: "a",
      question: "What was discussed in this session?",
    });
    assert.match(summary.answer, /rehearsal|checklist/i);
    assert.ok(summary.citations.length > 0);
    assert.equal(summary.foundInMeetings, true);
  });
});
