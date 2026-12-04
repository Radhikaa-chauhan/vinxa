"use client";

import { useCallback, useEffect, useRef } from "react";
import type { SttCredentials } from "@/lib/ai/providers/types";
import {
  AudioCaptureController,
  type AudioChunkSource,
  type AudioSourceMode,
} from "@/lib/audio/capture";
import {
  StreamingSttClient,
  type LiveTranscriptEvent,
} from "@/lib/audio/deepgram-stream";
import { useLiveSessionStore } from "@/stores/useLiveSessionStore";
import type {
  ActionItemDTO,
  SpeakerDTO,
  TranscriptSegmentDTO,
} from "@/types/vinxa";

export interface VoiceAssignCallbackResult {
  created: boolean;
  actionItem?: ActionItemDTO;
  syncedToThinkNCollab?: boolean;
  syncError?: string | null;
}

function hasVoiceAssignIntent(text: string): boolean {
  const wakeAndAssign =
    /\b(?:vinxa|vinca|vinza|vinsa|vinx|vin\s*x|vinka|winsa|wingsa|vincent)\b[\s,.:;-]*(?:you\s+)?(?:please\s+)?(?:assign|assigned|allocate|give|create\s+task)\b/i;
  const directAssignCommand =
    /\b(?:assign|assigned)\s+(?:this\s+|that\s+|a\s+|the\s+)?task\s+to\b/i;
  return wakeAndAssign.test(text) || directAssignCommand.test(text);
}

interface PendingSegmentPayload {
  speakerLabel: string;
  startMs: number;
  endMs: number;
  text: string;
  confidence: number | null;
  seq: number;
}

export function useRecorder(
  sessionId: string,
  language: string,
  userName?: string | null,
  onVoiceAssign?: (result: VoiceAssignCallbackResult) => void
) {
  const captureRef = useRef<AudioCaptureController | null>(null);
  const micSttRef = useRef<StreamingSttClient | null>(null);
  const tabSttRef = useRef<StreamingSttClient | null>(null);
  const pendingSaveRef = useRef<PendingSegmentPayload[]>([]);
  const pendingAudioRef = useRef<{ mic: Blob[]; tab: Blob[] }>({ mic: [], tab: [] });
  const flushingRef = useRef(false);
  const voiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceTriggerRef = useRef<{
    segmentId: string;
    startMs: number;
    seq: number;
  } | null>(null);

  const setRecordingState = useLiveSessionStore((s) => s.setRecordingState);
  const setSttStatus = useLiveSessionStore((s) => s.setSttStatus);
  const setAudioLevel = useLiveSessionStore((s) => s.setAudioLevel);
  const setError = useLiveSessionStore((s) => s.setError);
  const setInterim = useLiveSessionStore((s) => s.setInterim);
  const addOptimisticSegment = useLiveSessionStore(
    (s) => s.addOptimisticSegment
  );
  const reconcileSavedBatch = useLiveSessionStore((s) => s.reconcileSavedBatch);

  const flushPendingSegments = useCallback(async () => {
    if (flushingRef.current || pendingSaveRef.current.length === 0) return;
    flushingRef.current = true;

    try {
      while (pendingSaveRef.current.length > 0) {
        const batch = pendingSaveRef.current.slice(0, 20);
        const res = await fetch(`/api/sessions/${sessionId}/segments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ segments: batch }),
        });

        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            errBody.error ||
              `Failed to persist transcript segments (HTTP ${res.status}).`
          );
        }

        const data = (await res.json()) as {
          speakers: SpeakerDTO[];
          segments: Array<
            TranscriptSegmentDTO & { speaker?: SpeakerDTO | null }
          >;
        };

        pendingSaveRef.current.splice(0, batch.length);
        reconcileSavedBatch(
          data.speakers,
          data.segments.map((seg) => ({
            ...seg,
            speakerLabel: seg.speaker?.displayName ?? seg.speaker?.label ?? seg.speakerLabel,
            isFinal: true,
          }))
        );

        // Trigger live voice-command task assignment (debounced 2s so multi-segment phrases combine)
        for (const seg of data.segments) {
          if (hasVoiceAssignIntent(seg.text)) {
            voiceTriggerRef.current = {
              segmentId: seg.id,
              startMs: seg.startMs,
              seq: seg.seq,
            };
            if (voiceTimerRef.current) {
              clearTimeout(voiceTimerRef.current);
            }
            voiceTimerRef.current = setTimeout(() => {
              const trigger = voiceTriggerRef.current;
              voiceTriggerRef.current = null;
              if (!trigger) return;

              const allSegs = useLiveSessionStore.getState().segments;
              const combinedText = allSegs
                .filter((s) => s.seq >= trigger.seq - 1 && s.seq <= trigger.seq + 2)
                .map((s) => s.text)
                .join(" ");

              void fetch(`/api/sessions/${sessionId}/voice-assign`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  segmentId: trigger.segmentId,
                  text: combinedText || seg.text,
                  timestampMs: trigger.startMs,
                }),
              })
                .then((r) => (r.ok ? r.json() : null))
                .then((resData: VoiceAssignCallbackResult | null) => {
                  if (resData?.created) {
                    onVoiceAssign?.(resData);
                  }
                })
                .catch(() => {});
            }, 2000);
          }
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network issue while saving transcript. Will retry automatically."
      );
    } finally {
      flushingRef.current = false;
    }
  }, [onVoiceAssign, reconcileSavedBatch, sessionId, setError]);

  const fetchSttCredentials = useCallback(async (): Promise<SttCredentials> => {
    const res = await fetch("/api/stt/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        language,
        diarize: true,
      }),
    });

    const data = (await res.json()) as {
      credentials?: SttCredentials;
      error?: string;
    };

    if (!res.ok || !data.credentials) {
      throw new Error(data.error || "Unable to obtain STT credentials.");
    }

    return data.credentials;
  }, [language, sessionId]);

  const handleTranscriptEvent = useCallback(
    (evt: LiveTranscriptEvent) => {
      const normalizedLabel =
        evt.speakerLabel === "Speaker 1" && userName?.trim()
          ? userName.trim()
          : evt.speakerLabel;

      if (!evt.isFinal) {
        setInterim({
          text: evt.text,
          speakerLabel: normalizedLabel,
          startMs: evt.startMs,
        });
        return;
      }

      const seq = useLiveSessionStore.getState().nextSeq;
      addOptimisticSegment({
        id: `local-${seq}`,
        sessionId,
        speakerId: null,
        speakerLabel: normalizedLabel,
        startMs: evt.startMs,
        endMs: evt.endMs,
        text: evt.text,
        confidence: evt.confidence,
        seq,
        isFinal: true,
      });

      pendingSaveRef.current.push({
        speakerLabel: normalizedLabel,
        startMs: evt.startMs,
        endMs: evt.endMs,
        text: evt.text,
        confidence: evt.confidence,
        seq,
      });
      void flushPendingSegments();
    },
    [addOptimisticSegment, flushPendingSegments, sessionId, setInterim, userName]
  );

  const start = useCallback(
    async (mode: AudioSourceMode = "mic") => {
      setError(null);
      setRecordingState("starting");
      pendingAudioRef.current = { mic: [], tab: [] };

      try {
        const capture = new AudioCaptureController({
          onChunk: (chunk: Blob, source: AudioChunkSource) => {
            const client = source === "tab" ? tabSttRef.current : micSttRef.current;
            if (client) client.sendAudio(chunk);
            else pendingAudioRef.current[source].push(chunk);
          },
          onLevel: (level) => {
            setAudioLevel(level);
          },
          onError: (msg) => {
            setError(msg);
          },
        });

        const { hasTabAudio } = await capture.start(mode);
        captureRef.current = capture;

        const micCredentials = await fetchSttCredentials();
        const micClient = new StreamingSttClient({
          onTranscript: handleTranscriptEvent,
          onStatusChange: (status) => {
            setSttStatus(status);
          },
          onError: (msg) => {
            setError(msg);
          },
          speakerPrefix: "Speaker",
          ...(hasTabAudio
            ? { fixedSpeakerLabel: userName?.trim() || "You" }
            : {}),
        });
        await micClient.connect(micCredentials, fetchSttCredentials);
        micSttRef.current = micClient;
        pendingAudioRef.current.mic.forEach((chunk) => micClient.sendAudio(chunk));
        pendingAudioRef.current.mic = [];

        if (hasTabAudio) {
          const tabCredentials = await fetchSttCredentials();
          const tabClient = new StreamingSttClient({
            onTranscript: handleTranscriptEvent,
            onStatusChange: () => {},
            onError: (msg) => {
              setError(msg);
            },
            speakerPrefix: "Meet Speaker",
          });
          await tabClient.connect(tabCredentials, fetchSttCredentials);
          tabSttRef.current = tabClient;
          pendingAudioRef.current.tab.forEach((chunk) => tabClient.sendAudio(chunk));
          pendingAudioRef.current.tab = [];
        }

        capture.beginStreaming();
        setRecordingState("recording");
      } catch (err) {
        pendingAudioRef.current = { mic: [], tab: [] };
        captureRef.current?.stop();
        captureRef.current = null;
        micSttRef.current?.disconnect();
        micSttRef.current = null;
        tabSttRef.current?.disconnect();
        tabSttRef.current = null;
        setRecordingState("idle");
        setSttStatus("idle");
        setError(
          err instanceof Error ? err.message : "Failed to start recording."
        );
      }
    },
    [
      fetchSttCredentials,
      handleTranscriptEvent,
      setAudioLevel,
      setError,
      setRecordingState,
      setSttStatus,
      userName,
    ]
  );

  const pause = useCallback(() => {
    captureRef.current?.pause();
    setRecordingState("paused");
  }, [setRecordingState]);

  const resume = useCallback(() => {
    captureRef.current?.resume();
    setRecordingState("recording");
  }, [setRecordingState]);

  const stop = useCallback(async () => {
    setRecordingState("stopping");
    captureRef.current?.stop();
    captureRef.current = null;
    await new Promise((resolve) => setTimeout(resolve, 500));

    micSttRef.current?.disconnect();
    micSttRef.current = null;
    tabSttRef.current?.disconnect();
    tabSttRef.current = null;

    setInterim(null);
    await flushPendingSegments();
    setRecordingState("idle");
  }, [flushPendingSegments, setInterim, setRecordingState]);

  useEffect(() => {
    return () => {
      captureRef.current?.stop();
      micSttRef.current?.disconnect();
      tabSttRef.current?.disconnect();
    };
  }, []);

  return {
    start,
    pause,
    resume,
    stop,
    flushPendingSegments,
  };
}
