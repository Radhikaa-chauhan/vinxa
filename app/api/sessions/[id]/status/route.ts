import { NextRequest, NextResponse } from "next/server";
import {
  requireAuthenticatedUser,
  requireOwnedSession,
} from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const session = await requireOwnedSession(id, auth.user.id);
  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  const latestJob = await prisma.processingJob.findFirst({
    where: { sessionId: session.id, userId: auth.user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    sessionId: session.id,
    status: session.status,
    job: latestJob,
  });
}
