import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import {
  RagChatPanel,
  type ChatMessageView,
} from "@/components/chat/RagChatPanel";
import type { RagCitation } from "@/lib/ai/rag";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

interface SearchPageProps {
  searchParams: Promise<{ sessionId?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { sessionId = "" } = await searchParams;
  const user = isDatabaseConfigured() ? await getAuthenticatedUser() : null;

  const [sessions, rawMessages] = user
    ? await Promise.all([
        prisma.session.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            _count: { select: { segments: true } },
          },
        }),
        prisma.chatMessage.findMany({
          where: { userId: user.id, sessionId: sessionId || null },
          orderBy: [{ createdAt: "desc" }, { role: "desc" }, { id: "desc" }],
          take: 50,
        }),
      ])
    : [[], []];

  const initialMessages: ChatMessageView[] = rawMessages.reverse().map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    citations: Array.isArray(m.citations)
      ? (m.citations as unknown as RagCitation[])
      : [],
  }));

  return (
    <AuthenticatedShell>
      <div className="mx-auto w-full max-w-5xl">
        <RagChatPanel
          key={sessionId}
          sessions={sessions}
          initialMessages={initialMessages}
          initialSessionId={sessionId}
        />
      </div>
    </AuthenticatedShell>
  );
}
