import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import {
  createThinkNCollabTask,
  listThinkNCollabMembers,
  normalizeDueDateYyyyMmDd,
  resolveMemberAssignee,
} from "@/lib/integrations/thinkncollab";
import { formatTimestampMs } from "@/lib/utils";

type RouteContext = { params: Promise<{ id: string }> };

const syncBodySchema = z.object({
  roomId: z.string().trim().optional(),
});

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const parsed = syncBodySchema.safeParse(body);

  const [actionItem, conn] = await Promise.all([
    prisma.actionItem.findFirst({
      where: { id, session: { userId: auth.user.id } },
      include: {
        session: {
          select: { id: true, title: true, thinkNCollabRoomId: true },
        },
      },
    }),
    prisma.thinkNCollabConnection.findUnique({
      where: { userId: auth.user.id },
    }),
  ]);

  if (!actionItem) {
    return NextResponse.json(
      { error: "Action item not found." },
      { status: 404 }
    );
  }

  if (!conn) {
    return NextResponse.json(
      {
        error:
          "ThinkNCollab workspace is not connected. Connect it in Settings first.",
      },
      { status: 400 }
    );
  }

  const targetRoomId =
    (parsed.success ? parsed.data.roomId : undefined) ||
    actionItem.session.thinkNCollabRoomId ||
    conn.defaultRoomId;

  if (!targetRoomId) {
    return NextResponse.json(
      {
        error:
          "No ThinkNCollab workspace room selected. Select a default room in Settings or on this session.",
      },
      { status: 400 }
    );
  }

  try {
    let assignee: string | undefined;
    if (actionItem.owner) {
      const members = await listThinkNCollabMembers(
        conn.mcpUrl,
        conn.apiToken,
        targetRoomId
      );
      assignee = resolveMemberAssignee(members, actionItem.owner);
    }

    const created = await createThinkNCollabTask(conn.mcpUrl, conn.apiToken, {
      roomId: targetRoomId,
      title: actionItem.task,
      description: `Created by VINXA from meeting "${actionItem.session.title}" (@${formatTimestampMs(
        actionItem.timestampMs
      )}).`,
      priority: "medium",
      dueDate: normalizeDueDateYyyyMmDd(actionItem.deadline),
      assignee,
    });

    const updated = await prisma.actionItem.update({
      where: { id: actionItem.id },
      data: {
        externalTaskId: created.taskId ?? "synced",
        externalRoomId: targetRoomId,
        syncedAt: new Date(),
      },
    });

    return NextResponse.json({
      actionItem: updated,
      externalTaskId: created.taskId,
      roomId: targetRoomId,
      assignee: assignee ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to create task in ThinkNCollab.",
      },
      { status: 502 }
    );
  }
}
