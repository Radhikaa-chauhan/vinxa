import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import { createSessionSchema } from "@/lib/validation/schemas";

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const sessions = await prisma.session.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: {
          segments: true,
          decisions: true,
          actionItems: true,
        },
      },
    },
  });

  return NextResponse.json({ sessions });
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

  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const now = new Date();
  const { title, type, language, consentStatement } = parsed.data;

  const session = await prisma.session.create({
    data: {
      userId: auth.user.id,
      title,
      type,
      language,
      status: "LIVE",
      consentGiven: true,
      consentAt: now,
      consentLogs: {
        create: {
          userId: auth.user.id,
          statementText: consentStatement,
          acceptedAt: now,
        },
      },
    },
  });

  return NextResponse.json({ session }, { status: 201 });
}
