import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { processVoiceTaskAssignment } from "@/lib/ai/voice-assign";
import {
  requireAuthenticatedUser,
  requireOwnedSession,
} from "@/lib/api/auth-guard";

type RouteContext = { params: Promise<{ id: string }> };

const voiceAssignSchema = z.object({
  segmentId: z.string().trim().optional(),
  text: z.string().trim().min(1).max(2000),
  timestampMs: z.number().int().nonnegative().default(0),
});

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

  const parsed = voiceAssignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const result = await processVoiceTaskAssignment({
      userId: auth.user.id,
      sessionId: session.id,
      segmentId: parsed.data.segmentId,
      commandText: parsed.data.text,
      timestampMs: parsed.data.timestampMs,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to process voice task assignment.",
      },
      { status: 500 }
    );
  }
}
