import { after, NextRequest, NextResponse } from "next/server";
import {
  requireAuthenticatedUser,
  requireOwnedSession,
} from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import { runPostSessionProcessing } from "@/lib/processing/orchestrator";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await requireOwnedSession(id, auth.user.id);
  if (!existing) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  if (existing.status !== "LIVE") {
    return NextResponse.json({ session: existing });
  }

  const endedAt = new Date();
  const durationSec = Math.max(
    1,
    Math.round((endedAt.getTime() - existing.startedAt.getTime()) / 1000)
  );

  const session = await prisma.session.update({
    where: { id: existing.id },
    data: {
      status: "PROCESSING",
      endedAt,
      durationSec,
    },
  });

  after(async () => {
    await runPostSessionProcessing(existing.id, auth.user.id);
  });

  return NextResponse.json({ session });
}
