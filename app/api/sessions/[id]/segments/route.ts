import { NextRequest, NextResponse } from "next/server";
import {
  requireAuthenticatedUser,
  requireOwnedSession,
} from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import { getSpeakerColor } from "@/lib/utils/speaker-colors";
import { batchSegmentsSchema } from "@/lib/validation/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const session = await requireOwnedSession(id, auth.user.id);
  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = batchSegmentsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  // Upsert each unique speaker label idempotently without holding an interactive transaction open
  const existingSpeakers = await prisma.speaker.findMany({
    where: { sessionId: session.id },
  });
  const speakerByLabel = new Map(existingSpeakers.map((sp) => [sp.label, sp]));

  const uniqueLabels = Array.from(
    new Set(parsed.data.segments.map((s) => s.speakerLabel))
  );

  for (const label of uniqueLabels) {
    if (!speakerByLabel.has(label)) {
      const defaultDisplayName =
        (label === "Speaker 1" || label === "You") && auth.user.name
          ? auth.user.name
          : label;

      const speaker = await prisma.speaker.upsert({
        where: {
          sessionId_label: {
            sessionId: session.id,
            label,
          },
        },
        update: {},
        create: {
          sessionId: session.id,
          label,
          displayName: defaultDisplayName,
          color: getSpeakerColor(speakerByLabel.size),
        },
      });
      speakerByLabel.set(speaker.label, speaker);
    }
  }

  const savedSegments = await Promise.all(
    parsed.data.segments.map((seg) => {
      const speaker = speakerByLabel.get(seg.speakerLabel)!;
      return prisma.transcriptSegment.upsert({
        where: {
          sessionId_seq: {
            sessionId: session.id,
            seq: seg.seq,
          },
        },
        update: {
          speakerId: speaker.id,
          startMs: seg.startMs,
          endMs: seg.endMs,
          text: seg.text,
          confidence: seg.confidence ?? null,
        },
        create: {
          sessionId: session.id,
          speakerId: speaker.id,
          startMs: seg.startMs,
          endMs: seg.endMs,
          text: seg.text,
          confidence: seg.confidence ?? null,
          seq: seg.seq,
        },
        include: { speaker: true },
      });
    })
  );

  return NextResponse.json(
    {
      segments: savedSegments,
      speakers: Array.from(speakerByLabel.values()),
    },
    { status: 201 }
  );
}
