export type SessionType =
  | "CLIENT_CALL"
  | "LECTURE"
  | "INTERVIEW"
  | "TEAM_MEETING"
  | "OTHER";

export type SessionStatus = "LIVE" | "PROCESSING" | "READY" | "FAILED";

export type ActionItemStatus = "OPEN" | "DONE";

export type ProcessingStage =
  | "PENDING"
  | "TRANSCRIPT_READY"
  | "EXTRACTION_RUNNING"
  | "EMBEDDING_RUNNING"
  | "INDEXING_COMPLETE"
  | "READY"
  | "FAILED";

export const RECORDING_CONSENT_STATEMENT =
  "Everyone in this conversation has consented to being recorded and transcribed.";

export interface SpeakerDTO {
  id: string;
  sessionId: string;
  label: string;
  displayName: string;
  color: string;
}

export interface TranscriptSegmentDTO {
  id: string;
  sessionId: string;
  speakerId: string | null;
  speakerLabel?: string;
  startMs: number;
  endMs: number;
  text: string;
  confidence: number | null;
  seq: number;
  isFinal?: boolean;
}

export interface DecisionDTO {
  id: string;
  sessionId: string;
  text: string;
  speakerId: string | null;
  segmentId: string | null;
  timestampMs: number;
}

export interface ActionItemDTO {
  id: string;
  sessionId: string;
  task: string;
  owner: string | null;
  deadline: string | null;
  status: ActionItemStatus;
  segmentId: string | null;
  timestampMs: number;
  externalTaskId?: string | null;
  externalRoomId?: string | null;
  syncedAt?: string | null;
}

export interface TopicDTO {
  id: string;
  sessionId: string;
  title: string;
  startMs: number;
  endMs: number;
}

export interface SummaryDTO {
  id: string;
  sessionId: string;
  executive: string[];
  detailed: string;
  rollingSummary: string | null;
}

export interface SessionOverviewDTO {
  id: string;
  title: string;
  type: SessionType;
  status: SessionStatus;
  language: string;
  startedAt: string;
  endedAt: string | null;
  durationSec: number | null;
  consentGiven: boolean;
  consentAt: string | null;
  thinkNCollabRoomId?: string | null;
  thinkNCollabRoomName?: string | null;
  createdAt: string;
}
