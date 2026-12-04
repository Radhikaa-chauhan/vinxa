import { create } from "zustand";
import type { SpeakerDTO, TranscriptSegmentDTO } from "@/types/vinxa";

export type RecordingState =
  | "idle"
  | "starting"
  | "recording"
  | "paused"
  | "stopping";

export type SttConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "closed";

export interface InterimTranscript {
  text: string;
  speakerLabel: string;
  startMs: number;
}

interface LiveSessionState {
  sessionId: string | null;
  recordingState: RecordingState;
  sttStatus: SttConnectionStatus;
  audioLevel: number;
  autoScroll: boolean;
  error: string | null;
  speakers: SpeakerDTO[];
  segments: TranscriptSegmentDTO[];
  interim: InterimTranscript | null;
  nextSeq: number;

  hydrate: (
    sessionId: string,
    speakers: SpeakerDTO[],
    segments: TranscriptSegmentDTO[]
  ) => void;
  setRecordingState: (state: RecordingState) => void;
  setSttStatus: (status: SttConnectionStatus) => void;
  setAudioLevel: (level: number) => void;
  setAutoScroll: (enabled: boolean) => void;
  setError: (error: string | null) => void;
  setInterim: (interim: InterimTranscript | null) => void;
  addOptimisticSegment: (segment: TranscriptSegmentDTO) => void;
  reconcileSavedBatch: (
    speakers: SpeakerDTO[],
    savedSegments: TranscriptSegmentDTO[]
  ) => void;
  renameSpeakerLocal: (speakerId: string, displayName: string) => void;
  reset: () => void;
}

export const useLiveSessionStore = create<LiveSessionState>((set) => ({
  sessionId: null,
  recordingState: "idle",
  sttStatus: "idle",
  audioLevel: 0,
  autoScroll: true,
  error: null,
  speakers: [],
  segments: [],
  interim: null,
  nextSeq: 0,

  hydrate: (sessionId, speakers, segments) => {
    const maxSeq = segments.reduce((max, s) => Math.max(max, s.seq), -1);
    set({
      sessionId,
      speakers,
      segments,
      nextSeq: maxSeq + 1,
      interim: null,
      error: null,
    });
  },

  setRecordingState: (recordingState) => set({ recordingState }),
  setSttStatus: (sttStatus) => set({ sttStatus }),
  setAudioLevel: (audioLevel) => set({ audioLevel }),
  setAutoScroll: (autoScroll) => set({ autoScroll }),
  setError: (error) => set({ error }),
  setInterim: (interim) => set({ interim }),

  addOptimisticSegment: (segment) =>
    set((state) => ({
      segments: [...state.segments, segment],
      interim: null,
      nextSeq: Math.max(state.nextSeq, segment.seq + 1),
    })),

  reconcileSavedBatch: (speakers, savedSegments) =>
    set((state) => {
      const bySeq = new Map(state.segments.map((s) => [s.seq, s]));
      for (const saved of savedSegments) {
        bySeq.set(saved.seq, saved);
      }
      const merged = Array.from(bySeq.values()).sort((a, b) => a.seq - b.seq);
      return {
        speakers,
        segments: merged,
      };
    }),

  renameSpeakerLocal: (speakerId, displayName) =>
    set((state) => ({
      speakers: state.speakers.map((sp) =>
        sp.id === speakerId ? { ...sp, displayName } : sp
      ),
    })),

  reset: () =>
    set({
      sessionId: null,
      recordingState: "idle",
      sttStatus: "idle",
      audioLevel: 0,
      autoScroll: true,
      error: null,
      speakers: [],
      segments: [],
      interim: null,
      nextSeq: 0,
    }),
}));
