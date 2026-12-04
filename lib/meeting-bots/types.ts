export type MeetingBotStatus =
  | "SCHEDULED"
  | "JOINING"
  | "WAITING_FOR_ADMISSION"
  | "RECORDING"
  | "STOPPING"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export interface CreateBotInput {
  meetingUrl: string;
  botName: string;
  sessionId: string;
  userId: string;
  language?: string;
}

export interface MeetingBotRecord {
  id: string;
  providerBotId: string;
  status?: string;
  payload?: unknown;
}

export interface MeetingBotProvider {
  createBot(input: CreateBotInput): Promise<MeetingBotRecord>;
  stopBot(providerBotId: string): Promise<void>;
  getBot(providerBotId: string): Promise<Record<string, unknown>>;
}
