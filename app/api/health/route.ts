import { NextRequest, NextResponse } from "next/server";
import {
  getEmbeddingProvider,
  getLlmProvider,
  getSttProvider,
} from "@/lib/ai/providers";
import {
  getServerEnv,
  isDatabaseConfigured,
  isEmbeddingConfigured,
  isLlmConfigured,
  isSttConfigured,
  isSupabaseConfigured,
} from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: NextRequest) {
  const probeProviders =
    request.nextUrl.searchParams.get("probe") === "providers";
  const env = getServerEnv();

  let databaseStatus: { configured: boolean; ok: boolean; message: string } = {
    configured: isDatabaseConfigured(),
    ok: false,
    message: "DATABASE_URL not configured",
  };

  if (databaseStatus.configured) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      const vectorExt = await prisma.$queryRaw<Array<{ extname: string }>>`
        SELECT extname FROM pg_extension WHERE extname = 'vector'
      `;
      const pgvectorEnabled = vectorExt.length > 0;
      databaseStatus = {
        configured: true,
        ok: true,
        message: pgvectorEnabled
          ? "PostgreSQL connected (pgvector enabled)"
          : "PostgreSQL connected (run prisma/sql/001_enable_pgvector_and_rls.sql to enable pgvector)",
      };
    } catch (error) {
      databaseStatus = {
        configured: true,
        ok: false,
        message:
          error instanceof Error ? error.message : "Database connection failed",
      };
    }
  }

  const sttProvider = getSttProvider();
  const llmProvider = getLlmProvider();
  const embeddingProvider = getEmbeddingProvider();

  const providers = {
    stt: {
      provider: sttProvider.name,
      configured: isSttConfigured(),
      ...(probeProviders
        ? await sttProvider.healthCheck()
        : {
            ok: true,
            message: isSttConfigured()
              ? "Configured (pass ?probe=providers to verify live API)"
              : "Using mock fallback until STT_API_KEY is set",
          }),
    },
    llm: {
      provider: llmProvider.name,
      model: env.LLM_MODEL,
      configured: isLlmConfigured(),
      ...(probeProviders
        ? await llmProvider.healthCheck()
        : {
            ok: true,
            message: isLlmConfigured()
              ? "Configured (pass ?probe=providers to verify live API)"
              : "Using mock fallback until LLM_API_KEY is set",
          }),
    },
    embedding: {
      provider: embeddingProvider.name,
      model: env.EMBEDDING_MODEL,
      dimensions: embeddingProvider.dimensions,
      configured: isEmbeddingConfigured(),
      ...(probeProviders
        ? await embeddingProvider.healthCheck()
        : {
            ok: true,
            message: isEmbeddingConfigured()
              ? "Configured (pass ?probe=providers to verify live API)"
              : "Using mock fallback until LLM_API_KEY/EMBEDDING_API_KEY is set",
          }),
    },
  };

  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    supabase: {
      configured: isSupabaseConfigured(),
    },
    database: databaseStatus,
    providers,
  });
}
