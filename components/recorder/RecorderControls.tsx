"use client";

import { Mic, Monitor, Pause, Play, Square, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LevelMeter } from "./LevelMeter";
import { useLiveSessionStore } from "@/stores/useLiveSessionStore";
import type { AudioSourceMode } from "@/lib/audio/capture";
import type {
  RecordingState,
  SttConnectionStatus,
} from "@/stores/useLiveSessionStore";

interface RecorderControlsProps {
  sessionStatus: "LIVE" | "PROCESSING" | "READY" | "FAILED";
  recordingState: RecordingState;
  sttStatus: SttConnectionStatus;
  sourceMode: AudioSourceMode;
  onSourceModeChange: (mode: AudioSourceMode) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onEndSession: () => void;
  endingSession?: boolean;
}

export function RecorderControls({
  sessionStatus,
  recordingState,
  sttStatus,
  sourceMode,
  onSourceModeChange,
  onStart,
  onPause,
  onResume,
  onStop,
  onEndSession,
  endingSession = false,
}: RecorderControlsProps) {
  const isLiveSession = sessionStatus === "LIVE";

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/80 p-4">
      <div className="flex flex-wrap items-center gap-4">
        <LiveLevelMeter recordingState={recordingState} />

        {sttStatus !== "idle" && (
          <Badge
            variant={
              sttStatus === "connected"
                ? "success"
                : sttStatus === "reconnecting" || sttStatus === "connecting"
                ? "warning"
                : "outline"
            }
          >
            STT: {sttStatus}
          </Badge>
        )}
      </div>

      {isLiveSession ? (
        <div className="flex flex-wrap items-center gap-2">
          {recordingState === "idle" && (
            <>
              <div className="flex rounded-lg border border-zinc-700 bg-zinc-950 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => onSourceModeChange("mic")}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    sourceMode === "mic"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  Mic
                </button>
                <button
                  type="button"
                  onClick={() => onSourceModeChange("mic+tab")}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    sourceMode === "mic+tab"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Mic + Tab
                </button>
              </div>

              <Button onClick={onStart}>
                <Mic className="h-4 w-4" />
                Start Listening
              </Button>
            </>
          )}

          {recordingState === "starting" && (
            <Button disabled>Connecting...</Button>
          )}

          {recordingState === "recording" && (
            <>
              <Button variant="secondary" onClick={onPause}>
                <Pause className="h-4 w-4" />
                Pause
              </Button>
              <Button variant="outline" onClick={onStop}>
                <Square className="h-4 w-4" />
                Stop Capture
              </Button>
            </>
          )}

          {recordingState === "paused" && (
            <>
              <Button onClick={onResume}>
                <Play className="h-4 w-4" />
                Resume
              </Button>
              <Button variant="outline" onClick={onStop}>
                <Square className="h-4 w-4" />
                Stop Capture
              </Button>
            </>
          )}

          {recordingState === "stopping" && (
            <Button variant="outline" disabled>
              Flushing...
            </Button>
          )}

          <Button
            variant="destructive"
            onClick={onEndSession}
            disabled={endingSession || recordingState === "starting"}
          >
            <CheckCircle className="h-4 w-4" />
            {endingSession ? "Ending..." : "End Session"}
          </Button>
        </div>
      ) : (
        <Badge variant="success">Session {sessionStatus}</Badge>
      )}
    </div>
  );
}

function LiveLevelMeter({ recordingState }: { recordingState: RecordingState }) {
  const level = useLiveSessionStore((state) => state.audioLevel);
  return <LevelMeter level={level} recordingState={recordingState} />;
}
