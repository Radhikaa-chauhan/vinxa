import { NextRequest, NextResponse } from "next/server";
import {
  requireAuthenticatedUser,
  requireOwnedSession,
} from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import { deletePrivateAudioPaths } from "@/lib/storage/audio";
import { updateSessionSchema } from "@/lib/validation/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const session = await prisma.session.findFirst({
    where: { id, userId: auth.user.id },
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
  });

  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  return NextResponse.json({ session });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await requireOwnedSession(id, auth.user.id);
  if (!existing) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const session = await prisma.session.update({
    where: { id: existing.id },
    data: parsed.data,
  });

  return NextResponse.json({ session });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await requireOwnedSession(id, auth.user.id);
  if (!existing) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  if (existing.audioPath) {
    const storageRes = await deletePrivateAudioPaths([existing.audioPath]);
    if (!storageRes.ok) {
      return NextResponse.json(
        {
          error: `Audio storage deletion failed (${storageRes.error}). Session record was preserved so deletion can be retried.`,
        },
        { status: 502 }
      );
    }
  }

  await prisma.session.delete({ where: { id: existing.id } });
  return NextResponse.json({ deleted: true, id: existing.id });
}
