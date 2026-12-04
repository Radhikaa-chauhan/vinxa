import { z } from "zod";

export const googleMeetUrlSchema = z.string().url().refine((value) => {
  try { return new URL(value).hostname === "meet.google.com"; } catch { return false; }
}, "Enter a valid Google Meet URL.");
import { RECORDING_CONSENT_STATEMENT } from "@/types/vinxa";

export const sessionTypeSchema = z.enum([
  "CLIENT_CALL",
  "LECTURE",
  "INTERVIEW",
  "TEAM_MEETING",
  "OTHER",
]);

export const createSessionSchema = z.object({
  title: z.string().trim().min(1, "Session title is required").max(200),
  type: sessionTypeSchema.default("TEAM_MEETING"),
  language: z.string().trim().min(2).max(20).default("multi"),
  consentGiven: z.literal(true, {
    error: "Recording consent must be confirmed before starting a session.",
  }),
  consentStatement: z
    .string()
    .trim()
    .default(RECORDING_CONSENT_STATEMENT),
});

export const updateSessionSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  type: sessionTypeSchema.optional(),
  thinkNCollabRoomId: z.string().trim().max(120).nullable().optional(),
  thinkNCollabRoomName: z.string().trim().max(200).nullable().optional(),
});

export const sttTokenRequestSchema = z.object({
  sessionId: z.string().trim().min(1),
  language: z.string().trim().min(2).max(20).optional(),
  diarize: z.boolean().optional(),
});

export const transcriptSegmentInputSchema = z.object({
  speakerLabel: z.string().trim().min(1).max(64).default("Speaker 1"),
  startMs: z.number().int().nonnegative(),
  endMs: z.number().int().nonnegative(),
  text: z.string().trim().min(1).max(8000),
  confidence: z.number().min(0).max(1).nullable().optional(),
  seq: z.number().int().nonnegative(),
});

export const batchSegmentsSchema = z.object({
  segments: z.array(transcriptSegmentInputSchema).min(1).max(200),
});

export const renameSpeakerSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
});

export const updateActionItemSchema = z.object({
  task: z.string().trim().min(1).max(500).optional(),
  owner: z.string().trim().max(120).nullable().optional(),
  deadline: z.string().trim().max(120).nullable().optional(),
  status: z.enum(["OPEN", "DONE"]).optional(),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(500),
  sessionId: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

export const chatRequestSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  sessionId: z.string().trim().optional(),
});
