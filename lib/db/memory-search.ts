import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { searchSessionChunks, type SearchChunksOptions, type VectorSearchHit } from "./vector";

export interface ChatHit {
  id: string;
  kind: "CHAT";
  sessionId: string | null;
  sessionTitle: string;
  role: "USER" | "ASSISTANT";
  text: string;
}

export type MemoryHit = VectorSearchHit | ChatHit;
export type MemorySource = "all" | "meetings" | "chats";

export async function searchMemory(
  options: SearchChunksOptions & {
    source?: MemorySource;
    includeSessionTranscriptFallback?: boolean;
  }
): Promise<MemoryHit[]> {
  const { query, userId, sessionId, sessionType, speaker, fromDate, toDate, source = "all" } = options;
  const limit = Math.min(30, Math.max(1, options.limit ?? 10));
  // Match individual non-stopwords so conversational questions need not occur verbatim.
  const terms = Prisma.sql`(SELECT string_agg(quote_literal(term), ' | ')::tsquery
    FROM unnest(tsvector_to_array(to_tsvector('english', ${query}))) AS terms(term))`;
  const filters = Prisma.join([
    Prisma.sql`TRUE`,
    ...(sessionId ? [Prisma.sql`s.id = ${sessionId}`] : []),
    ...(sessionType ? [Prisma.sql`s.type = ${sessionType}::"SessionType"`] : []),
    ...(fromDate ? [Prisma.sql`s."startedAt" >= ${fromDate}`] : []),
    ...(toDate ? [Prisma.sql`s."startedAt" <= ${toDate}`] : []),
  ], " AND ");
  const [semantic, segments, chats] = await Promise.all([
    source === "chats" ? [] : searchSessionChunks(options),
    source === "chats" ? [] : prisma.$queryRaw<(Omit<VectorSearchHit, "sessionDate"> & { sessionDate: Date })[]>`
      SELECT t.id, 'TRANSCRIPT' AS kind, t.text, t."startMs", t."endMs", ARRAY[t.id] AS "segmentIds",
        s.id AS "sessionId", s.title AS "sessionTitle", s.type::text AS "sessionType",
        s."startedAt" AS "sessionDate", p."displayName" AS "speakerLabel",
        ts_rank(to_tsvector('english', t.text), q)::float8 AS score
      FROM "TranscriptSegment" t JOIN "Session" s ON s.id = t."sessionId"
      LEFT JOIN "Speaker" p ON p.id = t."speakerId", ${terms} AS search(q)
      WHERE s."userId" = ${userId}::uuid AND ${filters}
        ${speaker ? Prisma.sql`AND p."displayName" ILIKE ${`%${speaker}%`}` : Prisma.empty}
        AND to_tsvector('english', t.text) @@ q
      ORDER BY score DESC, t.id LIMIT ${limit}`,
    source === "meetings" || speaker ? [] : prisma.$queryRaw<ChatHit[]>`
      SELECT m.id, 'CHAT' AS kind, m.content AS text, m.role::text AS role, m."sessionId",
        coalesce(s.title, 'All meetings chat') AS "sessionTitle"
      FROM "ChatMessage" m LEFT JOIN "Session" s ON s.id = m."sessionId" AND s."userId" = m."userId",
        ${terms} AS search(q)
      WHERE m."userId" = ${userId}::uuid AND ${filters} AND to_tsvector('english', m.content) @@ q
      ORDER BY ts_rank(to_tsvector('english', m.content), q) DESC, m."createdAt" DESC, m.id LIMIT ${limit}`,
  ]);
  // Interleave ranks, not raw scores: cosine similarity and text rank have different scales.
  const hits: MemoryHit[] = [];
  const seenSegments = new Set<string>();
  const lexical = segments.map(s => ({ ...s, sessionDate: s.sessionDate.toISOString() }));
  for (let i = 0; i < limit; i++) {
    for (const hit of [lexical[i], chats[i], semantic[i]]) {
      if (!hit) continue;
      if (hit.kind === "TRANSCRIPT") {
        if (hit.segmentIds.length && hit.segmentIds.every(id => seenSegments.has(id))) continue;
        hit.segmentIds.forEach(id => seenSegments.add(id));
      }
      hits.push(hit);
      if (hits.length === limit) return hits;
    }
  }

  if (
    hits.length === 0 &&
    sessionId &&
    source !== "chats" &&
    options.includeSessionTranscriptFallback
  ) {
    const transcript = await prisma.$queryRaw<
      Array<Omit<VectorSearchHit, "sessionDate"> & { sessionDate: Date }>
    >`
      SELECT t.id, 'TRANSCRIPT' AS kind, t.text, t."startMs", t."endMs",
        ARRAY[t.id] AS "segmentIds", s.id AS "sessionId",
        s.title AS "sessionTitle", s.type::text AS "sessionType",
        s."startedAt" AS "sessionDate", p."displayName" AS "speakerLabel",
        0::float8 AS score
      FROM "TranscriptSegment" t
      JOIN "Session" s ON s.id = t."sessionId"
      LEFT JOIN "Speaker" p ON p.id = t."speakerId"
      WHERE s."userId" = ${userId}::uuid
        AND s.id = ${sessionId}
        ${speaker ? Prisma.sql`AND p."displayName" ILIKE ${`%${speaker}%`}` : Prisma.empty}
      ORDER BY t.seq ASC
      LIMIT ${limit}
    `;

    return transcript.map((hit) => ({
      ...hit,
      sessionDate: hit.sessionDate.toISOString(),
    }));
  }

  return hits;
}
