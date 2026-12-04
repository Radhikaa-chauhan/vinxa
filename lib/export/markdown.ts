import { formatTimestampMs } from "@/lib/utils";

export interface ExportableSessionData {
  id: string;
  title: string;
  type: string;
  status: string;
  language: string;
  startedAt: Date;
  endedAt: Date | null;
  durationSec: number | null;
  summary: {
    executive: unknown;
    detailed: string;
  } | null;
  decisions: Array<{
    text: string;
    timestampMs: number;
  }>;
  actionItems: Array<{
    task: string;
    owner: string | null;
    deadline: string | null;
    status: string;
    timestampMs: number;
  }>;
  topics: Array<{
    title: string;
    startMs: number;
    endMs: number;
  }>;
  segments: Array<{
    startMs: number;
    text: string;
    speaker: { displayName: string } | null;
  }>;
}

export function generateSessionMarkdown(session: ExportableSessionData): string {
  const lines: string[] = [];

  lines.push(`# ${session.title}`);
  lines.push("");
  lines.push(`- **Type:** ${session.type.replace("_", " ")}`);
  lines.push(`- **Status:** ${session.status}`);
  lines.push(`- **Language:** ${session.language}`);
  lines.push(`- **Started:** ${session.startedAt.toISOString()}`);
  if (session.durationSec) {
    lines.push(`- **Duration:** ${Math.round(session.durationSec / 60)} min`);
  }
  lines.push("");

  const execPoints = Array.isArray(session.summary?.executive)
    ? (session.summary.executive as string[])
    : [];

  if (execPoints.length > 0) {
    lines.push("## Executive Summary");
    for (const point of execPoints) {
      lines.push(`- ${point}`);
    }
    lines.push("");
  }

  if (session.summary?.detailed) {
    lines.push("## Detailed Summary");
    lines.push(session.summary.detailed);
    lines.push("");
  }

  if (session.topics.length > 0) {
    lines.push("## Topics");
    for (const t of session.topics) {
      lines.push(
        `- **${t.title}** (${formatTimestampMs(t.startMs)} – ${formatTimestampMs(
          t.endMs
        )})`
      );
    }
    lines.push("");
  }

  if (session.decisions.length > 0) {
    lines.push("## Decisions");
    for (const d of session.decisions) {
      lines.push(`- [${formatTimestampMs(d.timestampMs)}] ${d.text}`);
    }
    lines.push("");
  }

  if (session.actionItems.length > 0) {
    lines.push("## Action Items");
    for (const a of session.actionItems) {
      const check = a.status === "DONE" ? "x" : " ";
      const meta = [
        a.owner ? `Owner: ${a.owner}` : null,
        a.deadline ? `Deadline: ${a.deadline}` : null,
        `@${formatTimestampMs(a.timestampMs)}`,
      ]
        .filter(Boolean)
        .join(" | ");
      lines.push(`- [${check}] ${a.task} *(${meta})*`);
    }
    lines.push("");
  }

  lines.push("## Full Transcript");
  if (session.segments.length === 0) {
    lines.push("_No transcript segments recorded._");
  } else {
    for (const seg of session.segments) {
      const speaker = seg.speaker?.displayName ?? "Speaker 1";
      lines.push(
        `- **[${formatTimestampMs(seg.startMs)}] ${speaker}:** ${seg.text}`
      );
    }
  }
  lines.push("");

  return lines.join("\n");
}
