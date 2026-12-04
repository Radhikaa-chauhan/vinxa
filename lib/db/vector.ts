import { Prisma } from "@prisma/client";
import { getEmbeddingProvider } from "@/lib/ai/providers";
import { prisma } from "@/lib/db/prisma";

export interface IndexableChunkItem {
  kind: "TRANSCRIPT" | "DECISION" | "ACTION_ITEM";
  text: string;
  startMs: number;
  endMs: number;
  speakerLabel: string | null;
  segmentIds: string[];
}

export interface VectorSearchHit {
  id: string;
  sessionId: string;
  sessionTitle: string;
  sessionType: string;
  sessionDate: string;
  kind: "TRANSCRIPT" | "DECISION" | "ACTION_ITEM";
  text: string;
  startMs: number;
  endMs: number;
  speakerLabel: string | null;
  segmentIds: string[];
  score: number;
}

export function toPgVectorLiteral(values: number[]): string {
  return `[${values.map((v) => (Number.isFinite(v) ? v.toFixed(6) : "0")).join(",")}]`;
}

/**
 * Replaces all vector chunks for a session and indexes newly generated embeddings.
 */
export async function indexSessionChunks(
  sessionId: string,
  userId: string,
  items: IndexableChunkItem[]
): Promise<number> {
  await prisma.chunk.deleteMany({ where: { sessionId, userId } });
  if (items.length === 0) return 0;

  const embedder = getEmbeddingProvider();
  const vectors: number[][] = [];
  const batchSize = 20;

  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    const batchVectors = await embedder.embedBatch(slice.map((item) => item.text));
    vectors.push(...batchVectors);
  }

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const vectorLiteral = toPgVectorLiteral(vectors[i]);
    const id = crypto.randomUUID();

    await prisma.$executeRaw(
      Prisma.sql`
        INSERT INTO "Chunk" (
          "id", "sessionId", "userId", "kind", "text",
          "startMs", "endMs", "speakerLabel", "segmentIds", "embedding", "createdAt"
        )
        VALUES (
          ${id},
          ${sessionId},
          ${userId}::uuid,
          ${item.kind}::"ChunkKind",
          ${item.text},
          ${item.startMs},
          ${item.endMs},
          ${item.speakerLabel},
          ${item.segmentIds}::text[],
          ${vectorLiteral}::vector,
          NOW()
        )
      `
    );
  }

  return items.length;
}

export interface SearchChunksOptions {
  userId: string;
  query: string;
  sessionId?: string;
  sessionType?: string;
  speaker?: string;
  fromDate?: Date;
  toDate?: Date;
  limit?: number;
}

/**
 * Performs cosine-similarity semantic search over pgvector chunks owned by the user.
 */
export async function searchSessionChunks(
  options: SearchChunksOptions
): Promise<VectorSearchHit[]> {
  const embedder = getEmbeddingProvider();
  const queryVec = await embedder.embedText(options.query);
  const vectorLiteral = toPgVectorLiteral(queryVec);
  const limit = Math.min(30, Math.max(1, options.limit ?? 10));

  const conditions: Prisma.Sql[] = [
    Prisma.sql`c."userId" = ${options.userId}::uuid`,
    Prisma.sql`c."embedding" IS NOT NULL`,
  ];

  if (options.sessionId) {
    conditions.push(Prisma.sql`c."sessionId" = ${options.sessionId}`);
  }
  if (options.sessionType) {
    conditions.push(
      Prisma.sql`s."type" = ${options.sessionType}::"SessionType"`
    );
  }
  if (options.speaker) {
    const pattern = `%${options.speaker}%`;
    conditions.push(Prisma.sql`c."speakerLabel" ILIKE ${pattern}`);
  }
  if (options.fromDate) {
    conditions.push(Prisma.sql`s."startedAt" >= ${options.fromDate}`);
  }
  if (options.toDate) {
    conditions.push(Prisma.sql`s."startedAt" <= ${options.toDate}`);
  }

  const whereClause = Prisma.join(conditions, " AND ");

  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      sessionId: string;
      sessionTitle: string;
      sessionType: string;
      sessionDate: Date;
      kind: "TRANSCRIPT" | "DECISION" | "ACTION_ITEM";
      text: string;
      startMs: number;
      endMs: number;
      speakerLabel: string | null;
      segmentIds: string[];
      score: number;
    }>
  >(
    Prisma.sql`
      SELECT
        c."id",
        c."sessionId",
        s."title" AS "sessionTitle",
        s."type"::text AS "sessionType",
        s."startedAt" AS "sessionDate",
        c."kind"::text AS "kind",
        c."text",
        c."startMs",
        c."endMs",
        c."speakerLabel",
        c."segmentIds",
        (1 - (c."embedding" <=> ${vectorLiteral}::vector))::float AS "score"
      FROM "Chunk" c
      INNER JOIN "Session" s ON s."id" = c."sessionId"
      WHERE ${whereClause}
      ORDER BY c."embedding" <=> ${vectorLiteral}::vector ASC
      LIMIT ${limit}
    `
  );

  return rows.map((row) => ({
    ...row,
    sessionDate: row.sessionDate.toISOString(),
  }));
}
