"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, PauseCircle, PlayCircle, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTimestampMs } from "@/lib/utils";
import type { InterimTranscript } from "@/stores/useLiveSessionStore";
import type { SpeakerDTO, TranscriptSegmentDTO } from "@/types/vinxa";
import { SegmentRow } from "./SegmentRow";
import { SpeakerChip } from "./SpeakerChip";

interface TranscriptPanelProps {
  segments: TranscriptSegmentDTO[];
  speakers: SpeakerDTO[];
  interim: InterimTranscript | null;
  autoScroll: boolean;
  onToggleAutoScroll: (enabled: boolean) => void;
  onRenameSpeaker: (speakerId: string, newName: string) => Promise<void>;
  highlightedSegmentId?: string | null;
}

export function TranscriptPanel({
  segments,
  speakers,
  interim,
  autoScroll,
  onToggleAutoScroll,
  onRenameSpeaker,
  highlightedSegmentId = null,
}: TranscriptPanelProps) {
  const transcriptScrollRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);

  const speakerMap = new Map(speakers.map((sp) => [sp.id, sp]));
  const speakerByLabel = new Map(speakers.map((sp) => [sp.label, sp]));

  useEffect(() => {
    if (autoScroll) {
      const container = transcriptScrollRef.current;
      if (container) {
        container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      }
    }
  }, [segments.length, interim?.text, autoScroll]);

  async function handleCopy() {
    const text = segments
      .map((seg) => {
        const sp =
          (seg.speakerId ? speakerMap.get(seg.speakerId) : undefined) ??
          (seg.speakerLabel ? speakerByLabel.get(seg.speakerLabel) : undefined);
        const name = sp?.displayName ?? seg.speakerLabel ?? "Speaker 1";
        return `[${formatTimestampMs(seg.startMs)}] ${name}: ${seg.text}`;
      })
      .join("\n");

    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="border-b border-zinc-800/80 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Live Transcript</CardTitle>
            <p className="text-xs text-zinc-400 mt-1">
              Automatic speaker identification may be imperfect. Click any
              speaker label to rename all their segments.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onToggleAutoScroll(!autoScroll)}
            >
              {autoScroll ? (
                <>
                  <PauseCircle className="h-3.5 w-3.5" />
                  Pause Scroll
                </>
              ) : (
                <>
                  <PlayCircle className="h-3.5 w-3.5" />
                  Auto-Scroll
                </>
              )}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleCopy()}
              disabled={segments.length === 0}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-zinc-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </Button>
          </div>
        </div>

        {speakers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-3">
            <span className="flex items-center gap-1 text-xs text-zinc-400">
              <Users className="h-3.5 w-3.5" />
              Speakers:
            </span>
            {speakers.map((sp) => (
              <SpeakerChip
                key={sp.id}
                speaker={sp}
                onRename={onRenameSpeaker}
              />
            ))}
          </div>
        )}
      </CardHeader>

      <CardContent className="p-0">
        <div ref={transcriptScrollRef} className="p-4 max-h-[540px] overflow-y-auto space-y-1">
        {segments.length === 0 && !interim ? (
          <div className="py-16 text-center text-sm text-zinc-400">
            Click <strong>Start Listening</strong> above to begin live
            transcription.
          </div>
        ) : (
          <>
            {segments.map((seg) => {
              const speaker =
                (seg.speakerId ? speakerMap.get(seg.speakerId) : undefined) ??
                (seg.speakerLabel
                  ? speakerByLabel.get(seg.speakerLabel)
                  : undefined);
              return (
                <SegmentRow
                  key={`${seg.seq}-${seg.id}`}
                  segment={seg}
                  speaker={speaker}
                  highlighted={highlightedSegmentId === seg.id}
                  onRenameSpeaker={onRenameSpeaker}
                />
              );
            })}

            {interim && (
              <div className="rounded-lg border border-dashed border-zinc-700 bg-zinc-900/40 px-4 py-3">
                <div className="flex items-center gap-2 mb-1">
                  <SpeakerChip
                    speaker={speakerByLabel.get(interim.speakerLabel)}
                    fallbackLabel={interim.speakerLabel}
                    editable={false}
                  />
                  <span className="font-mono text-xs text-zinc-500">
                    {formatTimestampMs(interim.startMs)}
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    listening...
                  </span>
                </div>
                <p className="text-sm italic text-zinc-400">{interim.text}</p>
              </div>
            )}
          </>
        )}
        </div>
      </CardContent>
    </Card>
  );
}
