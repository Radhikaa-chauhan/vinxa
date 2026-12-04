import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { verifyRecallSignature } from "@/lib/meeting-bots/recall-signature";
import { getSpeakerColor } from "@/lib/utils/speaker-colors";
import { hasVoiceAssignIntent, processVoiceTaskAssignment } from "@/lib/ai/voice-assign";

export const runtime = "nodejs";

type RecallRealtimeEvent = {
  event?: string;
  data?: {
    data?: {
      words?: Array<{ text?: string; start_timestamp?: { relative?: number }; end_timestamp?: { relative?: number } }>;
      participant?: { id?: number; name?: string | null };
    };
    bot?: { metadata?: Record<string, unknown> };
  };
};

export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!verifyRecallSignature(raw, request.headers)) {
    return NextResponse.json({ error: "Invalid Recall signature." }, { status: 401 });
  }
  let event: RecallRealtimeEvent;
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (event?.event !== "transcript.data" && event?.event !== "transcript.partial_data") return NextResponse.json({ ok: true });

  const payload = event?.data?.data ?? {};
  const botMetadata = event?.data?.bot?.metadata ?? {};
  const sessionId = typeof botMetadata.vinxaSessionId === "string" ? botMetadata.vinxaSessionId : null;
  const text = Array.isArray(payload.words) ? payload.words.map((word: { text?: string }) => word.text ?? "").join(" ").trim() : "";
  if (!sessionId || !text || event.event !== "transcript.data") return NextResponse.json({ ok: true });
  const startMs = Math.round(Number(payload.words?.[0]?.start_timestamp?.relative ?? 0) * 1000);
  const endMs = Math.round(Number(payload.words?.at(-1)?.end_timestamp?.relative ?? startMs / 1000) * 1000);
  const participantName = typeof payload.participant?.name === "string" && payload.participant.name.trim() ? payload.participant.name.trim() : `Speaker ${Number(payload.participant?.id ?? 0) + 1}`;
  const session = await prisma.session.findUnique({ where: { id: sessionId }, select: { id: true, userId: true } });
  if (!session) return NextResponse.json({ ok: true });
  const existing = await prisma.transcriptSegment.findFirst({ where: { sessionId, startMs, text } });
  if (existing) return NextResponse.json({ ok: true });
  const speaker = await prisma.speaker.upsert({ where: { sessionId_label: { sessionId, label: participantName } }, update: { displayName: participantName }, create: { sessionId, label: participantName, displayName: participantName, color: getSpeakerColor(0) } });
  const last = await prisma.transcriptSegment.findFirst({ where: { sessionId }, orderBy: { seq: "desc" }, select: { seq: true } });
  const createdSegment = await prisma.transcriptSegment.create({ data: { sessionId, speakerId: speaker.id, startMs, endMs, text, confidence: null, seq: (last?.seq ?? -1) + 1 } });
  // Recall bot audio does not pass through the browser recorder, so handle
  // VINXA voice commands here as well as in the local microphone path.
  if (hasVoiceAssignIntent(text)) {
    await processVoiceTaskAssignment({
      userId: session.userId,
      sessionId,
      segmentId: createdSegment.id,
      commandText: text,
      timestampMs: startMs,
    }).catch(() => {
      // Keep webhook delivery successful; the transcript remains persisted.
    });
  }
  return NextResponse.json({ ok: true });
}
