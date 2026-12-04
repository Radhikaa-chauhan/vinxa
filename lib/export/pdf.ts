import { jsPDF } from "jspdf";
import { formatTimestampMs } from "@/lib/utils";
import type { ExportableSessionData } from "./markdown";

export function generateSessionPdf(session: ExportableSessionData): Uint8Array {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (heightNeeded = 18) => {
    if (y + heightNeeded > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const writeHeading = (text: string) => {
    ensureSpace(28);
    y += 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(text, margin, y);
    y += 18;
  };

  const writeWrapped = (text: string, fontSize = 10, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(15);
      doc.text(line, margin, y);
      y += 14;
    }
  };

  // Title & metadata
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize(session.title, maxWidth) as string[];
  for (const line of titleLines) {
    ensureSpace(24);
    doc.text(line, margin, y);
    y += 22;
  }

  writeWrapped(
    `Type: ${session.type.replace("_", " ")}  |  Language: ${
      session.language
    }  |  Started: ${session.startedAt.toISOString()}`,
    9
  );
  y += 6;

  const execPoints = Array.isArray(session.summary?.executive)
    ? (session.summary.executive as string[])
    : [];

  if (execPoints.length > 0) {
    writeHeading("Executive Summary");
    for (const point of execPoints) {
      writeWrapped(`• ${point}`, 10);
    }
  }

  if (session.summary?.detailed) {
    writeHeading("Detailed Summary");
    writeWrapped(session.summary.detailed, 10);
  }

  if (session.topics.length > 0) {
    writeHeading("Topics");
    for (const t of session.topics) {
      writeWrapped(
        `• ${t.title} (${formatTimestampMs(t.startMs)} – ${formatTimestampMs(
          t.endMs
        )})`,
        10
      );
    }
  }

  if (session.decisions.length > 0) {
    writeHeading("Decisions");
    for (const d of session.decisions) {
      writeWrapped(`[${formatTimestampMs(d.timestampMs)}] ${d.text}`, 10);
    }
  }

  if (session.actionItems.length > 0) {
    writeHeading("Action Items");
    for (const a of session.actionItems) {
      const box = a.status === "DONE" ? "[x]" : "[ ]";
      const meta = [
        a.owner ? `Owner: ${a.owner}` : null,
        a.deadline ? `Deadline: ${a.deadline}` : null,
        `@${formatTimestampMs(a.timestampMs)}`,
      ]
        .filter(Boolean)
        .join(" | ");
      writeWrapped(`${box} ${a.task} (${meta})`, 10);
    }
  }

  writeHeading("Transcript");
  if (session.segments.length === 0) {
    writeWrapped("No transcript segments recorded.", 10);
  } else {
    for (const seg of session.segments) {
      const speaker = seg.speaker?.displayName ?? "Speaker 1";
      writeWrapped(
        `[${formatTimestampMs(seg.startMs)}] ${speaker}: ${seg.text}`,
        9.5
      );
    }
  }

  const arrayBuffer = doc.output("arraybuffer");
  return new Uint8Array(arrayBuffer);
}
