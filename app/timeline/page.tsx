import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Clock } from "lucide-react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";
import { formatTimestampMs } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DecisionTimelinePage() {
  const user = isDatabaseConfigured() ? await getAuthenticatedUser() : null;

  const decisions = user
    ? await prisma.decision.findMany({
        where: { session: { userId: user.id } },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          session: { select: { id: true, title: true, startedAt: true, type: true } },
          speaker: { select: { displayName: true } },
        },
      })
    : [];

  return (
    <AuthenticatedShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Decision Timeline
          </h1>
          <p className="text-sm text-slate-400">
            Chronological record of confirmed decisions across all your
            meetings, linked to source transcripts.
          </p>
        </div>

        <Card>
          <CardHeader className="border-b border-slate-800/80 pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              All Decisions ({decisions.length})
            </CardTitle>
            <CardDescription>
              Click any decision to jump directly to the moment it was made.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {decisions.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">
                No decisions recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {decisions.map((d) => {
                  const href = `/sessions/${d.session.id}?${
                    d.segmentId
                      ? `segment=${encodeURIComponent(d.segmentId)}&`
                      : ""
                  }t=${d.timestampMs}`;
                  return (
                    <Link
                      key={d.id}
                      href={href}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4 hover:border-indigo-500/50 hover:bg-slate-900/70 transition-colors"
                    >
                      <div className="space-y-1.5">
                        <p className="text-sm font-medium text-slate-100">
                          {d.text}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <Badge variant="outline">{d.session.title}</Badge>
                          {d.speaker && <span>By {d.speaker.displayName}</span>}
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(d.session.startedAt).toLocaleDateString()}{" "}
                            @ {formatTimestampMs(d.timestampMs)}
                          </span>
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-indigo-300 shrink-0" />
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AuthenticatedShell>
  );
}
