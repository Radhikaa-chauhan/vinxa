"use client";

import { cn } from "@/lib/utils";
import type { RecordingState } from "@/stores/useLiveSessionStore";

interface LevelMeterProps {
  level: number;
  recordingState: RecordingState;
}

export function LevelMeter({ level, recordingState }: LevelMeterProps) {
  const bars = 16;
  const activeBars = Math.round((level / 100) * bars);

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1.5">
        <span
          className={cn(
            "h-2.5 w-2.5 rounded-full",
            recordingState === "recording"
              ? "bg-rose-500 animate-pulse"
              : recordingState === "paused"
              ? "bg-amber-400"
              : "bg-slate-600"
          )}
        />
        <span className="text-xs font-medium uppercase tracking-wider text-slate-300">
          {recordingState === "recording"
            ? "Listening"
            : recordingState === "paused"
            ? "Paused"
            : recordingState === "starting"
            ? "Connecting"
            : "Idle"}
        </span>
      </div>

      <div
        className="flex items-end gap-0.5 h-5"
        aria-label={`Audio level ${level}%`}
      >
        {Array.from({ length: bars }).map((_, i) => {
          const isActive = i < activeBars && recordingState === "recording";
          return (
            <span
              key={i}
              className={cn(
                "w-1 rounded-full transition-all duration-75",
                isActive
                  ? i > 12
                    ? "bg-rose-400"
                    : i > 8
                    ? "bg-amber-400"
                    : "bg-emerald-400"
                  : "bg-slate-800"
              )}
              style={{ height: `${Math.max(25, ((i + 1) / bars) * 100)}%` }}
            />
          );
        })}
      </div>
    </div>
  );
}
