import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import {
  DEFAULT_THINKNCOLLAB_MCP_URL,
  listThinkNCollabRooms,
  normalizeMcpUrl,
} from "@/lib/integrations/thinkncollab";

const upsertConnectionSchema = z.object({
  mcpUrl: z.string().trim().optional(),
  apiToken: z.string().trim().optional(),
  defaultRoomId: z.string().trim().nullable().optional(),
  defaultRoomName: z.string().trim().nullable().optional(),
});

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const conn = await prisma.thinkNCollabConnection.findUnique({
    where: { userId: auth.user.id },
  });

  if (!conn) {
    return NextResponse.json({
      connected: false,
      mcpUrl: DEFAULT_THINKNCOLLAB_MCP_URL,
      defaultRoomId: null,
      defaultRoomName: null,
      rooms: [],
    });
  }

  let rooms: Array<{ id: string; name: string }> = [];
  let warning: string | null = null;

  try {
    rooms = await listThinkNCollabRooms(conn.mcpUrl, conn.apiToken);
  } catch (err) {
    warning =
      err instanceof Error ? err.message : "Could not load ThinkNCollab rooms.";
  }

  return NextResponse.json({
    connected: true,
    mcpUrl: conn.mcpUrl,
    defaultRoomId: conn.defaultRoomId,
    defaultRoomName: conn.defaultRoomName,
    rooms,
    warning,
  });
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

  const parsed = upsertConnectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await prisma.thinkNCollabConnection.findUnique({
    where: { userId: auth.user.id },
  });

  const token = parsed.data.apiToken || existing?.apiToken;
  if (!token) {
    return NextResponse.json(
      { error: "ThinkNCollab Personal Access Token is required." },
      { status: 400 }
    );
  }

  const mcpUrl = normalizeMcpUrl(
    parsed.data.mcpUrl || existing?.mcpUrl || DEFAULT_THINKNCOLLAB_MCP_URL
  );

  let rooms: Array<{ id: string; name: string }> = [];
  try {
    rooms = await listThinkNCollabRooms(mcpUrl, token);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Failed to connect to ThinkNCollab: ${err.message}`
            : "Failed to connect to ThinkNCollab.",
      },
      { status: 502 }
    );
  }

  const selectedRoom = parsed.data.defaultRoomId
    ? rooms.find((r) => r.id === parsed.data.defaultRoomId)
    : rooms.length === 1
    ? rooms[0]
    : existing?.defaultRoomId
    ? rooms.find((r) => r.id === existing.defaultRoomId)
    : undefined;

  const saved = await prisma.thinkNCollabConnection.upsert({
    where: { userId: auth.user.id },
    update: {
      mcpUrl,
      apiToken: token,
      defaultRoomId:
        parsed.data.defaultRoomId !== undefined
          ? parsed.data.defaultRoomId
          : selectedRoom?.id ?? existing?.defaultRoomId ?? null,
      defaultRoomName:
        parsed.data.defaultRoomName !== undefined
          ? parsed.data.defaultRoomName
          : selectedRoom?.name ?? existing?.defaultRoomName ?? null,
    },
    create: {
      userId: auth.user.id,
      mcpUrl,
      apiToken: token,
      defaultRoomId: selectedRoom?.id ?? null,
      defaultRoomName: selectedRoom?.name ?? null,
    },
  });

  return NextResponse.json({
    connected: true,
    mcpUrl: saved.mcpUrl,
    defaultRoomId: saved.defaultRoomId,
    defaultRoomName: saved.defaultRoomName,
    rooms,
  });
}

export async function DELETE() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  await prisma.thinkNCollabConnection.deleteMany({
    where: { userId: auth.user.id },
  });

  return NextResponse.json({ connected: false });
}
