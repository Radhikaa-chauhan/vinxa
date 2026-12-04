"use client";

import { formatTimestampMs } from "@/lib/utils";
import type { SpeakerDTO, TranscriptSegmentDTO } from "@/types/vinxa";
import { SpeakerChip } from "./SpeakerChip";

interface SegmentRowProps {
  segment: TranscriptSegmentDTO;
  speaker?: SpeakerDTO | null;
  highlighted?: boolean;
  onRenameSpeaker?: (speakerId: string, newName: string) => Promise<void>;
}

export function SegmentRow({
  segment,
  speaker,
  highlighted = false,
  onRenameSpeaker,
}: SegmentRowProps) {
  return (
    <div
      id={`segment-${segment.id}`}
      className={`group rounded-lg border px-4 py-3 transition-colors ${
        highlighted
          ? "border-zinc-500/60 bg-zinc-500/10"
          : "border-transparent hover:border-zinc-800 hover:bg-zinc-900/60"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2">
          <SpeakerChip
            speaker={speaker}
            fallbackLabel={segment.speakerLabel ?? "Speaker 1"}
            onRename={onRenameSpeaker}
          />
          <span className="font-mono text-xs text-zinc-500">
            {formatTimestampMs(segment.startMs)}
          </span>
        </div>

        {typeof segment.confidence === "number" && (
          <span className="text-[11px] text-zinc-500">
            {Math.round(segment.confidence * 100)}% conf
          </span>
        )}
      </div>

      <p className="text-sm leading-relaxed text-zinc-200">{segment.text}</p>
    </div>
  );
}
