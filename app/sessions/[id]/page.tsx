import { notFound, redirect } from "next/navigation";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { SessionWorkspace } from "@/components/sessions/SessionWorkspace";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

interface SessionPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ segment?: string; t?: string }>;
}

export default async function SessionDetailPage({
  params,
  searchParams,
}: SessionPageProps) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const { segment: initialSegmentId, t: initialTimeParam } =
    await searchParams;
  const initialTimestampMs = initialTimeParam ? Number(initialTimeParam) : null;

  const [session, tncConn] = await Promise.all([
    prisma.session.findFirst({
      where: { id, userId: user.id },
      include: {
        speakers: { orderBy: { label: "asc" } },
        segments: {
          orderBy: { seq: "asc" },
          include: { speaker: true },
        },
        summary: true,
        decisions: { orderBy: { timestampMs: "asc" } },
        actionItems: { orderBy: { timestampMs: "asc" } },
        topics: { orderBy: { startMs: "asc" } },
      },
    }),
    prisma.thinkNCollabConnection.findUnique({
      where: { userId: user.id },
      select: { defaultRoomId: true, defaultRoomName: true },
    }),
  ]);

  if (!session) {
    notFound();
  }

  const executiveList = Array.isArray(session.summary?.executive)
    ? (session.summary.executive as string[])
    : [];

  return (
    <AuthenticatedShell>
      <SessionWorkspace
        key={`${session.id}:${session.status}:${session.actionItems.length}`}
        session={{
          id: session.id,
          title: session.title,
          type: session.type,
          status: session.status,
          language: session.language,
          startedAt: session.startedAt.toISOString(),
          endedAt: session.endedAt ? session.endedAt.toISOString() : null,
          durationSec: session.durationSec,
          consentGiven: session.consentGiven,
          consentAt: session.consentAt
            ? session.consentAt.toISOString()
            : null,
          thinkNCollabRoomId: session.thinkNCollabRoomId,
          thinkNCollabRoomName: session.thinkNCollabRoomName,
          createdAt: session.createdAt.toISOString(),
        }}
        initialSpeakers={session.speakers}
        initialSegments={session.segments.map((seg) => ({
          id: seg.id,
          sessionId: seg.sessionId,
          speakerId: seg.speakerId,
          speakerLabel: seg.speaker?.label,
          startMs: seg.startMs,
          endMs: seg.endMs,
          text: seg.text,
          confidence: seg.confidence,
          seq: seg.seq,
          isFinal: true,
        }))}
        initialSummary={
          session.summary
            ? {
                id: session.summary.id,
                sessionId: session.summary.sessionId,
                executive: executiveList,
                detailed: session.summary.detailed,
                rollingSummary: session.summary.rollingSummary,
              }
            : null
        }
        initialDecisions={session.decisions}
        initialActionItems={session.actionItems.map((a) => ({
          id: a.id,
          sessionId: a.sessionId,
          task: a.task,
          owner: a.owner,
          deadline: a.deadline,
          status: a.status,
          segmentId: a.segmentId,
          timestampMs: a.timestampMs,
          externalTaskId: a.externalTaskId,
          externalRoomId: a.externalRoomId,
          syncedAt: a.syncedAt ? a.syncedAt.toISOString() : null,
        }))}
        initialTopics={session.topics}
        currentUserName={user.name}
        thinkNCollabConnected={Boolean(tncConn)}
        defaultThinkNCollabRoom={
          tncConn?.defaultRoomId
            ? {
                id: tncConn.defaultRoomId,
                name: tncConn.defaultRoomName ?? tncConn.defaultRoomId,
              }
            : null
        }
        initialHighlightSegmentId={initialSegmentId ?? null}
        initialHighlightTimestampMs={
          initialTimestampMs !== null && !Number.isNaN(initialTimestampMs)
            ? initialTimestampMs
            : null
        }
      />
    </AuthenticatedShell>
  );
}
