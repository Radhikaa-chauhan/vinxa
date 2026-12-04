import type { z } from "zod";

export interface SttCredentials {
  provider: "deepgram" | "mock";
  websocketUrl: string;
  token: string;
  expiresAt: string;
  model: string;
  language: string;
  diarize: boolean;
}

export interface SttCredentialOptions {
  language?: string;
  diarize?: boolean;
  sessionId: string;
  userId: string;
}

export interface SttProvider {
  readonly name: string;
  issueTemporaryCredentials(options: SttCredentialOptions): Promise<SttCredentials>;
  healthCheck(): Promise<{ ok: boolean; message: string }>;
}

export interface LlmGenerateOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface LlmProvider {
  readonly name: string;
  generateText(options: LlmGenerateOptions): Promise<string>;
  generateStructured<T>(
    options: LlmGenerateOptions & { schema: z.ZodType<T> }
  ): Promise<T>;
  healthCheck(): Promise<{ ok: boolean; message: string }>;
}

export interface EmbeddingProvider {
  readonly name: string;
  readonly dimensions: number;
  embedText(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
  healthCheck(): Promise<{ ok: boolean; message: string }>;
}
