import {
  getServerEnv,
  isEmbeddingConfigured,
  isLlmConfigured,
  isSttConfigured,
} from "@/lib/config/env";
import { DeepgramSttProvider } from "./deepgram";
import { GeminiEmbeddingProvider, GeminiLlmProvider } from "./gemini";
import {
  MockEmbeddingProvider,
  MockLlmProvider,
  MockSttProvider,
} from "./mock";
import type { EmbeddingProvider, LlmProvider, SttProvider } from "./types";

export function getSttProvider(): SttProvider {
  const env = getServerEnv();
  if (isSttConfigured() && env.STT_PROVIDER === "deepgram") {
    return new DeepgramSttProvider(env.STT_API_KEY);
  }
  return new MockSttProvider();
}

export function getLlmProvider(): LlmProvider {
  const env = getServerEnv();
  if (isLlmConfigured() && env.LLM_PROVIDER === "gemini") {
    return new GeminiLlmProvider(env.LLM_API_KEY, env.LLM_MODEL);
  }
  return new MockLlmProvider();
}

export function getEmbeddingProvider(): EmbeddingProvider {
  const env = getServerEnv();
  const apiKey = env.EMBEDDING_API_KEY || env.LLM_API_KEY;
  if (isEmbeddingConfigured() && env.EMBEDDING_PROVIDER === "gemini") {
    return new GeminiEmbeddingProvider(
      apiKey,
      env.EMBEDDING_MODEL,
      env.EMBEDDING_DIMENSIONS
    );
  }
  return new MockEmbeddingProvider(env.EMBEDDING_DIMENSIONS);
}

export type {
  SttProvider,
  SttCredentials,
  SttCredentialOptions,
  LlmProvider,
  LlmGenerateOptions,
  EmbeddingProvider,
} from "./types";
