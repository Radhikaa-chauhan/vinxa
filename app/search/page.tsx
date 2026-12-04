import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import {
  RagChatPanel,
  type ChatMessageView,
} from "@/components/chat/RagChatPanel";
import { SemanticSearchPanel } from "@/components/search/SemanticSearchPanel";
import type { RagCitation } from "@/lib/ai/rag";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";
import { searchSessionChunks } from "@/lib/db/vector";

export const dynamic = "force-dynamic";

interface SearchPageProps {
  searchParams: Promise<{ q?: string; sessionId?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q = "", sessionId = "" } = await searchParams;
  const user = isDatabaseConfigured() ? await getAuthenticatedUser() : null;

  const [sessions, initialResults, rawMessages] = user
    ? await Promise.all([
        prisma.session.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          select: { id: true, title: true },
        }),
        q.trim()
          ? searchSessionChunks({
              userId: user.id,
              query: q.trim(),
              sessionId: sessionId || undefined,
              limit: 10,
            })
          : Promise.resolve([]),
        prisma.chatMessage.findMany({
          where: { userId: user.id, sessionId: sessionId || null },
          orderBy: { createdAt: "asc" },
          take: 50,
        }),
      ])
    : [[], [], []];

  const initialMessages: ChatMessageView[] = rawMessages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    citations: Array.isArray(m.citations)
      ? (m.citations as unknown as RagCitation[])
      : [],
  }));

  return (
    <AuthenticatedShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Meeting Memory, Search & RAG Chat
          </h1>
          <p className="text-sm text-slate-400">
            Search across meeting memory by meaning and ask grounded questions
            with verifiable transcript citations.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SemanticSearchPanel
              sessions={sessions}
              initialQuery={q}
              initialSessionId={sessionId}
              initialResults={initialResults}
            />
          </div>

          <div className="lg:col-span-5">
            <RagChatPanel
              sessions={sessions}
              initialMessages={initialMessages}
              initialSessionId={sessionId}
            />
          </div>
        </div>
      </div>
    </AuthenticatedShell>
  );
}
