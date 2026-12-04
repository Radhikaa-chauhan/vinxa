import { z } from "zod";

export const extractedDecisionSchema = z.object({
  text: z.string().trim().min(1),
  speakerLabel: z.string().trim().nullable().optional(),
  segmentId: z.string().trim().min(1),
});

export const extractedActionItemSchema = z.object({
  task: z.string().trim().min(1),
  owner: z.string().trim().nullable().optional(),
  deadline: z.string().trim().nullable().optional(),
  segmentId: z.string().trim().min(1),
});

export const extractedTopicSchema = z.object({
  title: z.string().trim().min(1),
  startSegmentId: z.string().trim().min(1),
  endSegmentId: z.string().trim().min(1),
});

export const meetingIntelligenceSchema = z.object({
  executiveSummary: z.array(z.string().trim().min(1)).min(1).max(6),
  detailedSummary: z.string().trim().min(1),
  decisions: z.array(extractedDecisionSchema),
  actionItems: z.array(extractedActionItemSchema),
  topics: z.array(extractedTopicSchema),
});

export type MeetingIntelligenceOutput = z.infer<
  typeof meetingIntelligenceSchema
>;

export const sectionSummarySchema = z.object({
  sectionTitle: z.string().trim().min(1),
  keyPoints: z.array(z.string().trim().min(1)).min(1).max(6),
  summary: z.string().trim().min(1),
});
