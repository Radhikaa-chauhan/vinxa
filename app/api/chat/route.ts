import { NextRequest, NextResponse } from "next/server";
import { answerWithMeetingRag } from "@/lib/ai/rag";
import {
  requireAuthenticatedUser,
  requireOwnedSession,
} from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import { chatRequestSchema } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const sessionId = request.nextUrl.searchParams.get("sessionId") || null;

  if (sessionId) {
    const owned = await requireOwnedSession(sessionId, auth.user.id);
    if (!owned) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }
  }

  const messages = await prisma.chatMessage.findMany({
    where: {
      userId: auth.user.id,
      sessionId,
    },
    orderBy: [{ createdAt: "desc" }, { role: "desc" }, { id: "desc" }],
    take: 50,
  });

  return NextResponse.json({ messages: messages.reverse() });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (parsed.data.sessionId) {
    const owned = await requireOwnedSession(
      parsed.data.sessionId,
      auth.user.id
    );
    if (!owned) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }
  }

  try {
    const result = await answerWithMeetingRag({
      userId: auth.user.id,
      question: parsed.data.question,
      sessionId: parsed.data.sessionId,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to generate answer.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const sessionId = request.nextUrl.searchParams.get("sessionId") || null;

  await prisma.chatMessage.deleteMany({
    where: {
      userId: auth.user.id,
      sessionId,
    },
  });

  return NextResponse.json({ cleared: true });
}
