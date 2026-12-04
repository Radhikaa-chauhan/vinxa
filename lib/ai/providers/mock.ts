import type { z } from "zod";
import type {
  EmbeddingProvider,
  LlmGenerateOptions,
  LlmProvider,
  SttCredentialOptions,
  SttCredentials,
  SttProvider,
} from "./types";

/**
 * Deterministic mock STT provider used when STT_API_KEY is not configured yet.
 */
export class MockSttProvider implements SttProvider {
  readonly name = "mock";

  async issueTemporaryCredentials(
    options: SttCredentialOptions
  ): Promise<SttCredentials> {
    return {
      provider: "mock",
      websocketUrl: "mock://local-stt",
      token: `mock-token-${options.sessionId}`,
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      model: "mock-stream-v1",
      language: options.language || "multi",
      diarize: options.diarize ?? true,
    };
  }

  async healthCheck(): Promise<{ ok: boolean; message: string }> {
    return {
      ok: true,
      message: "Mock STT active (set STT_API_KEY for live Deepgram streaming)",
    };
  }
}

/**
 * Deterministic mock LLM provider used before LLM_API_KEY is configured.
 */
export class MockLlmProvider implements LlmProvider {
  readonly name = "mock";

  async generateText(options: LlmGenerateOptions): Promise<string> {
    return `[Mock LLM] Received prompt (${options.userPrompt.length} chars). Configure LLM_API_KEY for Gemini responses.`;
  }

  async generateStructured<T>(
    options: LlmGenerateOptions & { schema: z.ZodType<T> }
  ): Promise<T> {
    void options;
    throw new Error(
      "LLM_API_KEY is not configured. Add your Gemini API key to .env.local to run structured extraction."
    );
  }

  async healthCheck(): Promise<{ ok: boolean; message: string }> {
    return {
      ok: true,
      message: "Mock LLM active (set LLM_API_KEY for Gemini processing)",
    };
  }
}

/**
 * Deterministic normalized vector generator for local testing without an embedding key.
 */
export class MockEmbeddingProvider implements EmbeddingProvider {
  readonly name = "mock";
  readonly dimensions: number;

  constructor(dimensions = 768) {
    this.dimensions = dimensions;
  }

  async embedText(text: string): Promise<number[]> {
    const vector = new Array<number>(this.dimensions).fill(0);
    for (let i = 0; i < text.length; i++) {
      const idx = (text.charCodeAt(i) * (i + 1)) % this.dimensions;
      vector[idx] += 1;
    }
    const norm = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0)) || 1;
    return vector.map((val) => val / norm);
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    return Promise.all(texts.map((t) => this.embedText(t)));
  }

  async healthCheck(): Promise<{ ok: boolean; message: string }> {
    return {
      ok: true,
      message: `Mock embeddings active (${this.dimensions}d; set LLM_API_KEY/EMBEDDING_API_KEY for Gemini)`,
    };
  }
}
