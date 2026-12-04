import { GoogleGenAI } from "@google/genai";
import type { z } from "zod";
import type {
  EmbeddingProvider,
  LlmGenerateOptions,
  LlmProvider,
} from "./types";

/**
 * Gemini LLM adapter built on `@google/genai`, supporting text generation
 * and Zod-validated structured JSON extraction with automatic JSON cleanup.
 */
export class GeminiLlmProvider implements LlmProvider {
  readonly name = "gemini";
  private readonly client: GoogleGenAI;
  private readonly model: string;

  constructor(apiKey: string, model = "gemini-2.5-flash") {
    this.client = new GoogleGenAI({ apiKey });
    this.model = model;
  }

  async generateText(options: LlmGenerateOptions): Promise<string> {
    const response = await this.client.models.generateContent({
      model: this.model,
      contents: options.userPrompt,
      config: {
        systemInstruction: options.systemPrompt,
        temperature: options.temperature ?? 0.2,
        maxOutputTokens: options.maxOutputTokens ?? 4096,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error("Gemini returned an empty response.");
    }
    return text;
  }

  async generateStructured<T>(
    options: LlmGenerateOptions & { schema: z.ZodType<T> }
  ): Promise<T> {
    let lastError: unknown;

    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents:
          attempt === 0
            ? options.userPrompt
            : `${options.userPrompt}\n\nIMPORTANT: Return strictly valid JSON matching the requested schema.`,
        config: {
          systemInstruction: options.systemPrompt,
          temperature: options.temperature ?? 0.1,
          maxOutputTokens: options.maxOutputTokens ?? 4096,
          responseMimeType: "application/json",
        },
      });

      const raw = response.text?.trim() ?? "";
      try {
        const parsedJson = JSON.parse(raw);
        return options.schema.parse(parsedJson);
      } catch (err) {
        lastError = err;
      }
    }

    throw new Error(
      `Gemini structured output validation failed after retry: ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`
    );
  }

  async healthCheck(): Promise<{ ok: boolean; message: string }> {
    try {
      await this.client.models.get({ model: this.model });
      return { ok: true, message: `Gemini model ${this.model} reachable` };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Gemini check failed",
      };
    }
  }
}

/**
 * Gemini embedding adapter producing fixed-dimension vectors for pgvector storage.
 */
export class GeminiEmbeddingProvider implements EmbeddingProvider {
  readonly name = "gemini";
  readonly dimensions: number;
  private readonly client: GoogleGenAI;
  private readonly model: string;

  constructor(
    apiKey: string,
    model = "gemini-embedding-001",
    dimensions = 768
  ) {
    this.client = new GoogleGenAI({ apiKey });
    this.model = model;
    this.dimensions = dimensions;
  }

  async embedText(text: string): Promise<number[]> {
    const response = await this.client.models.embedContent({
      model: this.model,
      contents: text,
      config: {
        outputDimensionality: this.dimensions,
      },
    });

    const values = response.embeddings?.[0]?.values;
    if (!values || values.length === 0) {
      throw new Error("Gemini returned an empty embedding vector.");
    }
    return values;
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const response = await this.client.models.embedContent({
      model: this.model,
      contents: texts,
      config: {
        outputDimensionality: this.dimensions,
      },
    });

    const vectors = (response.embeddings ?? [])
      .map((item) => item.values ?? [])
      .filter((vec) => vec.length > 0);

    if (vectors.length !== texts.length) {
      throw new Error(
        `Expected ${texts.length} embeddings from Gemini, received ${vectors.length}.`
      );
    }
    return vectors;
  }

  async healthCheck(): Promise<{ ok: boolean; message: string }> {
    try {
      const vec = await this.embedText("VINXA health check");
      return {
        ok: vec.length === this.dimensions,
        message: `Gemini embeddings ready (${vec.length}d)`,
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Gemini embedding check failed",
      };
    }
  }
}
