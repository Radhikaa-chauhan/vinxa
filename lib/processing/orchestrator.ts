import { buildTranscriptChunks } from "@/lib/ai/chunking";
import { extractMeetingIntelligence } from "@/lib/ai/extract";
import { normalizeTranscriptSegments } from "@/lib/ai/normalize";
import { prisma } from "@/lib/db/prisma";
import { indexSessionChunks, type IndexableChunkItem } from "@/lib/db/vector";

const ACTIVE_JOB_STALE_MS = 2 * 60 * 1000;

/**
 * Runs or resumes post-session AI intelligence extraction and pgvector indexing.
 * Uses ProcessingJob to prevent duplicate concurrent runs and record failure details.
 */
export async function runPostSessionProcessing(
  sessionId: string,
  userId: string,
  options: { force?: boolean } = {}
): Promise<void> {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, userId },
    include: {
      segments: {
        orderBy: { seq: "asc" },
        include: { speaker: true },
      },
    },
  });

  if (!session) {
    throw new Error("Session not found for processing.");
  }

  const activeJob = await prisma.processingJob.findFirst({
    where: {
      sessionId,
      userId,
      jobType: "POST_SESSION_INTELLIGENCE",
      status: { in: ["EXTRACTION_RUNNING", "EMBEDDING_RUNNING"] },
    },
    orderBy: { createdAt: "desc" },
  });

  if (
    activeJob &&
    !options.force &&
    Date.now() - activeJob.updatedAt.getTime() < ACTIVE_JOB_STALE_MS
  ) {
    return;
  }

  const job = await prisma.processingJob.create({
    data: {
      sessionId,
      userId,
      jobType: "POST_SESSION_INTELLIGENCE",
      status: "EXTRACTION_RUNNING",
      attempts: 1,
      startedAt: new Date(),
    },
  });

  await prisma.session.update({
    where: { id: sessionId },
    data: { status: "PROCESSING" },
  });

  try {
    const rawSegments = session.segments.map((seg) => ({
      id: seg.id,
      speakerId: seg.speakerId,
      speakerLabel:
        seg.speaker?.displayName ?? seg.speaker?.label ?? "Speaker 1",
      startMs: seg.startMs,
      endMs: seg.endMs,
      text: seg.text,
      seq: seg.seq,
    }));

    const intelligence = await extractMeetingIntelligence(
      session.title,
      rawSegments
    );

    await prisma.$transaction([
      prisma.summary.upsert({
        where: { sessionId },
        update: {
          executive: intelligence.executiveSummary,
          detailed: intelligence.detailedSummary,
        },
        create: {
          sessionId,
          executive: intelligence.executiveSummary,
          detailed: intelligence.detailedSummary,
        },
      }),
      prisma.decision.deleteMany({ where: { sessionId } }),
      prisma.actionItem.deleteMany({ where: { sessionId } }),
      prisma.topic.deleteMany({ where: { sessionId } }),
      ...(intelligence.decisions.length > 0
        ? [
            prisma.decision.createMany({
              data: intelligence.decisions.map((d) => ({
                sessionId,
                text: d.text,
                speakerId: d.speakerId,
                segmentId: d.segmentId,
                timestampMs: d.timestampMs,
              })),
            }),
          ]
        : []),
      ...(intelligence.actionItems.length > 0
        ? [
            prisma.actionItem.createMany({
              data: intelligence.actionItems.map((a) => ({
                sessionId,
                task: a.task,
                owner: a.owner,
                deadline: a.deadline,
                status: "OPEN",
                segmentId: a.segmentId,
                timestampMs: a.timestampMs,
              })),
            }),
          ]
        : []),
      ...(intelligence.topics.length > 0
        ? [
            prisma.topic.createMany({
              data: intelligence.topics.map((t) => ({
                sessionId,
                title: t.title,
                startMs: t.startMs,
                endMs: t.endMs,
              })),
            }),
          ]
        : []),
      prisma.processingJob.update({
        where: { id: job.id },
        data: { status: "EMBEDDING_RUNNING" },
      }),
    ]);

    // Stage 3 & 4: Chunk transcript and index transcript + decisions + action items in pgvector
    const utterances = normalizeTranscriptSegments(rawSegments);
    const transcriptChunks = buildTranscriptChunks(utterances);

    const indexableItems: IndexableChunkItem[] = [
      ...transcriptChunks,
      ...intelligence.decisions.map((d) => ({
        kind: "DECISION" as const,
        text: `Decision: ${d.text}`,
        startMs: d.timestampMs,
        endMs: d.timestampMs,
        speakerLabel: null,
        segmentIds: [d.segmentId],
      })),
      ...intelligence.actionItems.map((a) => ({
        kind: "ACTION_ITEM" as const,
        text: `Action Item: ${a.task}${a.owner ? ` (Owner: ${a.owner})` : ""}${
          a.deadline ? ` (Deadline: ${a.deadline})` : ""
        }`,
        startMs: a.timestampMs,
        endMs: a.timestampMs,
        speakerLabel: a.owner,
        segmentIds: [a.segmentId],
      })),
    ];

    await indexSessionChunks(sessionId, userId, indexableItems);

    await prisma.$transaction([
      prisma.processingJob.update({
        where: { id: job.id },
        data: {
          status: "READY",
          completedAt: new Date(),
        },
      }),
      prisma.session.update({
        where: { id: sessionId },
        data: { status: "READY" },
      }),
    ]);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown processing failure";

    await prisma.$transaction([
      prisma.processingJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          errorCode: "PROCESSING_ERROR",
          errorDetail: message.slice(0, 1000),
          completedAt: new Date(),
        },
      }),
      prisma.session.update({
        where: { id: sessionId },
        data: { status: "FAILED" },
      }),
    ]);
  }
}
