import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { searchSessionChunks } from "@/lib/db/vector";
import { sessionTypeSchema } from "@/lib/validation/schemas";

const searchParamsSchema = z.object({
  q: z.string().trim().min(1, "Search query is required").max(500),
  sessionId: z.string().trim().optional(),
  type: sessionTypeSchema.optional(),
  speaker: z.string().trim().max(80).optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const rawParams = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = searchParamsSchema.safeParse(rawParams);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid search parameters.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { q, sessionId, type, speaker, from, to, limit } = parsed.data;
  const fromDate = from ? new Date(from) : undefined;
  const toDate = to ? new Date(to) : undefined;

  const results = await searchSessionChunks({
    userId: auth.user.id,
    query: q,
    sessionId: sessionId || undefined,
    sessionType: type,
    speaker: speaker || undefined,
    fromDate: fromDate && !Number.isNaN(fromDate.getTime()) ? fromDate : undefined,
    toDate: toDate && !Number.isNaN(toDate.getTime()) ? toDate : undefined,
    limit,
  });

  return NextResponse.json({ results });
}
