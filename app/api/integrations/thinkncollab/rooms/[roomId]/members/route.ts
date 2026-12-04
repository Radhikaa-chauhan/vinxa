import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import { listThinkNCollabMembers } from "@/lib/integrations/thinkncollab";

type RouteContext = { params: Promise<{ roomId: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { roomId } = await context.params;
  const conn = await prisma.thinkNCollabConnection.findUnique({
    where: { userId: auth.user.id },
  });

  if (!conn) {
    return NextResponse.json(
      { error: "ThinkNCollab is not connected." },
      { status: 400 }
    );
  }

  try {
    const members = await listThinkNCollabMembers(
      conn.mcpUrl,
      conn.apiToken,
      roomId
    );
    return NextResponse.json({ members });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load ThinkNCollab room members.",
      },
      { status: 502 }
    );
  }
}
