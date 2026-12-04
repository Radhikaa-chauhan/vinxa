import { z } from "zod";
import { getLlmProvider } from "@/lib/ai/providers";
import { prisma } from "@/lib/db/prisma";
import {
  createThinkNCollabTask,
  listThinkNCollabMembers,
  normalizeDueDateYyyyMmDd,
  resolveMemberAssignee,
} from "@/lib/integrations/thinkncollab";
import { formatTimestampMs } from "@/lib/utils";

const voiceAssignmentSchema = z.object({
  shouldCreate: z.boolean(),
  taskTitle: z.string().trim().max(300).default(""),
  assigneeName: z.string().trim().nullable().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional().default("medium"),
  dueDate: z.string().trim().nullable().optional(),
});

const VOICE_ASSIGN_SYSTEM_PROMPT = `You extract a task assignment from a live meeting voice command addressed to VINXA (note: speech-to-text may transcribe "Vinxa" as "Vinca", "Vincent", "Vinsa", or omit it in "assign task to <person>").
Use the recent conversation context if the user says "this task" or "that task" or if the task spans adjacent lines.
Return strictly valid JSON:
{
  "shouldCreate": boolean,
  "taskTitle": "concise actionable title (max 300 chars)",
  "assigneeName": "person's name or null if not stated",
  "priority": "low" | "medium" | "high" | "urgent",
  "dueDate": "YYYY-MM-DD or null if not stated"
}`;

export function hasVoiceAssignIntent(text: string): boolean {
  const wakeAndAssign =
    /\b(?:vinxa|vinca|vinza|vinsa|vinx|vin\s*x|vinka|winsa|wingsa|vincent)\b[\s,.:;-]*(?:you\s+)?(?:please\s+)?(?:assign|assigned|allocate|give|create\s+task)\b/i;
  const directAssignCommand =
    /\b(?:assign|assigned)\s+(?:this\s+|that\s+|a\s+|the\s+)?task\s+to\b/i;
  return wakeAndAssign.test(text) || directAssignCommand.test(text);
}

export async function processVoiceTaskAssignment(options: {
  userId: string;
  sessionId: string;
  segmentId?: string | null;
  commandText: string;
  timestampMs: number;
}) {
  const [session, recentSegments, conn] = await Promise.all([
    prisma.session.findFirst({
      where: { id: options.sessionId, userId: options.userId },
      select: { id: true, title: true, thinkNCollabRoomId: true },
    }),
    prisma.transcriptSegment.findMany({
      where: { sessionId: options.sessionId },
      orderBy: { seq: "desc" },
      take: 8,
      include: { speaker: { select: { displayName: true } } },
    }),
    prisma.thinkNCollabConnection.findUnique({
      where: { userId: options.userId },
    }),
  ]);

  if (!session) {
    throw new Error("Session not found.");
  }

  const contextLines = [...recentSegments]
    .reverse()
    .map(
      (s) =>
        `[${formatTimestampMs(s.startMs)}] ${
          s.speaker?.displayName ?? "Speaker"
        }: ${s.text}`
    )
    .join("\n");

  const llm = getLlmProvider();
  const extracted = await llm.generateStructured({
    systemPrompt: VOICE_ASSIGN_SYSTEM_PROMPT,
    userPrompt: `Today's date: ${new Date().toISOString().slice(0, 10)}
Meeting: ${session.title}

Recent conversation:
${contextLines}

Voice command:
"${options.commandText}"`,
    schema: voiceAssignmentSchema,
  });

  if (!extracted.shouldCreate || !extracted.taskTitle.trim()) {
    return { created: false as const };
  }

  const targetRoomId =
    session.thinkNCollabRoomId || conn?.defaultRoomId || null;

  let resolvedAssignee = extracted.assigneeName?.trim() || null;
  let externalTaskId: string | null = null;
  let externalRoomId: string | null = null;
  let syncedAt: Date | null = null;
  let syncError: string | null = null;

  if (conn && targetRoomId) {
    try {
      const members = await listThinkNCollabMembers(
        conn.mcpUrl,
        conn.apiToken,
        targetRoomId
      );
      const matched = resolveMemberAssignee(members, resolvedAssignee);
      if (matched) {
        resolvedAssignee = matched;
      }

      const created = await createThinkNCollabTask(conn.mcpUrl, conn.apiToken, {
        roomId: targetRoomId,
        title: extracted.taskTitle.trim(),
        description: `Assigned via VINXA voice command in "${session.title}" (@${formatTimestampMs(
          options.timestampMs
        )}): "${options.commandText}"`,
        priority: extracted.priority,
        dueDate: normalizeDueDateYyyyMmDd(extracted.dueDate),
        assignee: matched,
      });

      externalTaskId = created.taskId ?? "synced";
      externalRoomId = targetRoomId;
      syncedAt = new Date();
    } catch (err) {
      syncError =
        err instanceof Error ? err.message : "ThinkNCollab sync failed.";
    }
  }

  const actionItem = await prisma.actionItem.create({
    data: {
      sessionId: session.id,
      task: extracted.taskTitle.trim(),
      owner: resolvedAssignee,
      deadline: extracted.dueDate?.trim() || null,
      status: "OPEN",
      segmentId: options.segmentId ?? null,
      timestampMs: options.timestampMs,
      externalTaskId,
      externalRoomId,
      syncedAt,
    },
  });

  return {
    created: true as const,
    actionItem,
    syncedToThinkNCollab: Boolean(syncedAt),
    syncError,
  };
}
