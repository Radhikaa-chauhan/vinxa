import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import { updateActionItemSchema } from "@/lib/validation/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateActionItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await prisma.actionItem.findFirst({
    where: {
      id,
      session: { userId: auth.user.id },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Action item not found." },
      { status: 404 }
    );
  }

  const actionItem = await prisma.actionItem.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.task !== undefined ? { task: parsed.data.task } : {}),
      ...(parsed.data.owner !== undefined
        ? { owner: parsed.data.owner?.trim() || null }
        : {}),
      ...(parsed.data.deadline !== undefined
        ? { deadline: parsed.data.deadline?.trim() || null }
        : {}),
      ...(parsed.data.status !== undefined
        ? { status: parsed.data.status }
        : {}),
    },
  });

  return NextResponse.json({ actionItem });
}
