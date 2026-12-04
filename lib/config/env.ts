import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().optional().default(""),
  DIRECT_URL: z.string().optional().default(""),
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional().default(""),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
  SUPABASE_AUDIO_BUCKET: z.string().optional().default("vinxa-audio"),

  STT_PROVIDER: z.enum(["deepgram", "mock"]).optional().default("deepgram"),
  STT_API_KEY: z.string().optional().default(""),

  LLM_PROVIDER: z.enum(["gemini", "mock"]).optional().default("gemini"),
  LLM_API_KEY: z.string().optional().default(""),
  LLM_MODEL: z.string().optional().default("gemini-2.5-flash"),

  EMBEDDING_PROVIDER: z.enum(["gemini", "mock"]).optional().default("gemini"),
  EMBEDDING_API_KEY: z.string().optional().default(""),
  EMBEDDING_MODEL: z.string().optional().default("gemini-embedding-001"),
  EMBEDDING_DIMENSIONS: z.coerce.number().int().positive().optional().default(768),

  NEXT_PUBLIC_APP_URL: z.string().optional().default("http://localhost:3000"),
  RECALL_API_KEY: z.string().optional().default(""),
  RECALL_REGION: z.string().optional().default("us-west-2"),
  RECALL_WORKSPACE_VERIFICATION_SECRET: z.string().optional().default(""),
  RECALL_BOT_NAME: z.string().optional().default("VINXA AI Meeting Assistant"),
  RECALL_REALTIME_TRANSCRIPT_URL: z.preprocess((value) => value === "" ? undefined : value, z.string().url().optional()),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Parses and caches server-side environment variables safely without throwing
 * during build or local mock-mode bootstrapping.
 */
export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    console.warn("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
    cachedEnv = serverEnvSchema.parse({});
    return cachedEnv;
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

export function isDatabaseConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.DATABASE_URL && env.DATABASE_URL.startsWith("postgres"));
}

export function isSupabaseConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(
    env.NEXT_PUBLIC_SUPABASE_URL &&
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      !env.NEXT_PUBLIC_SUPABASE_URL.includes("[YOUR-PROJECT-REF]")
  );
}

export function isSttConfigured(): boolean {
  const env = getServerEnv();
  return env.STT_PROVIDER !== "mock" && Boolean(env.STT_API_KEY);
}

export function isLlmConfigured(): boolean {
  const env = getServerEnv();
  return env.LLM_PROVIDER !== "mock" && Boolean(env.LLM_API_KEY);
}

export function isEmbeddingConfigured(): boolean {
  const env = getServerEnv();
  const key = env.EMBEDDING_API_KEY || env.LLM_API_KEY;
  return env.EMBEDDING_PROVIDER !== "mock" && Boolean(key);
}
