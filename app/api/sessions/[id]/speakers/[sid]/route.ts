import { NextRequest, NextResponse } from "next/server";
import {
  requireAuthenticatedUser,
  requireOwnedSession,
} from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import { renameSpeakerSchema } from "@/lib/validation/schemas";

type RouteContext = { params: Promise<{ id: string; sid: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id, sid } = await context.params;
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

  const parsed = renameSpeakerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existingSpeaker = await prisma.speaker.findFirst({
    where: { id: sid, sessionId: session.id },
  });

  if (!existingSpeaker) {
    return NextResponse.json({ error: "Speaker not found." }, { status: 404 });
  }

  const speaker = await prisma.speaker.update({
    where: { id: existingSpeaker.id },
    data: { displayName: parsed.data.displayName },
  });

  return NextResponse.json({ speaker });
}
