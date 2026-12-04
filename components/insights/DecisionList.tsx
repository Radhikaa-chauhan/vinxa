"use client";

import { CheckCircle2, ArrowUpRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatTimestampMs } from "@/lib/utils";
import type { DecisionDTO, SpeakerDTO } from "@/types/vinxa";

interface DecisionListProps {
  decisions: DecisionDTO[];
  speakers: SpeakerDTO[];
  onJumpToSegment: (segmentId: string | null, timestampMs: number) => void;
}

export function DecisionList({
  decisions,
  speakers,
  onJumpToSegment,
}: DecisionListProps) {
  const speakerMap = new Map(speakers.map((s) => [s.id, s.displayName]));

  return (
    <Card>
      <CardHeader className="border-b border-slate-800/80 pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          Decisions ({decisions.length})
        </CardTitle>
        <CardDescription>
          Confirmed agreements linked to source transcript moments.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4 space-y-2.5">
        {decisions.length === 0 ? (
          <p className="text-sm text-slate-400 py-4 text-center">
            No explicit decisions extracted yet.
          </p>
        ) : (
          decisions.map((decision) => (
            <div
              key={decision.id}
              className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5"
            >
              <div className="space-y-1">
                <p className="text-sm text-slate-100">{decision.text}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  {decision.speakerId && speakerMap.has(decision.speakerId) && (
                    <span>By {speakerMap.get(decision.speakerId)}</span>
                  )}
                  <span className="font-mono">
                    {formatTimestampMs(decision.timestampMs)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onJumpToSegment(decision.segmentId, decision.timestampMs)
                }
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-xs text-indigo-300 hover:bg-slate-800 shrink-0"
              >
                Source
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
