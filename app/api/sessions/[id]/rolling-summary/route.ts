import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { updateRollingSummary } from "@/lib/ai/rolling-summary";
import {
  requireAuthenticatedUser,
  requireOwnedSession,
} from "@/lib/api/auth-guard";

type RouteContext = { params: Promise<{ id: string }> };

const rollingRequestSchema = z.object({
  afterSeq: z.number().int().min(-1).optional().default(-1),
});

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const session = await requireOwnedSession(id, auth.user.id);
  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = rollingRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request parameters." },
      { status: 400 }
    );
  }

  try {
    const result = await updateRollingSummary(id, parsed.data.afterSeq);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to update rolling summary.",
      },
      { status: 500 }
    );
  }
}
