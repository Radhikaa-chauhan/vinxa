import Link from "next/link";
import {
  Mic,
  Clock,
  CheckSquare,
  FileText,
  Plus,
  ArrowUpRight,
  Search,
} from "lucide-react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = isDatabaseConfigured() ? await getAuthenticatedUser() : null;

  const [sessions, statRows] = user
    ? await Promise.all([prisma.session.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          title: true,
          status: true,
          type: true,
          createdAt: true,
          _count: {
            select: {
              segments: true,
            },
          },
        },
      }), prisma.$queryRaw<Array<{
        totalSessions: bigint;
        totalDuration: bigint | null;
        totalActions: bigint;
        openActions: bigint;
      }>>`
        SELECT
          (SELECT COUNT(*) FROM "Session" WHERE "userId" = ${user.id}::uuid) AS "totalSessions",
          (SELECT SUM("durationSec") FROM "Session" WHERE "userId" = ${user.id}::uuid) AS "totalDuration",
          (SELECT COUNT(*) FROM "ActionItem" a JOIN "Session" s ON s.id = a."sessionId" WHERE s."userId" = ${user.id}::uuid) AS "totalActions",
          (SELECT COUNT(*) FROM "ActionItem" a JOIN "Session" s ON s.id = a."sessionId" WHERE s."userId" = ${user.id}::uuid AND a.status = 'OPEN') AS "openActions"
      `])
    : [[], []];

  const totals = statRows[0];
  const totalSessions = Number(totals?.totalSessions ?? 0);
  const totalActions = Number(totals?.totalActions ?? 0);
  const openActions = Number(totals?.openActions ?? 0);

  const hoursProcessed = (
    Number(totals?.totalDuration ?? 0) / 3600
  ).toFixed(1);

  const stats = [
    { label: "Total Sessions", value: String(totalSessions), icon: FileText },
    { label: "Hours Processed", value: `${hoursProcessed}h`, icon: Clock },
    {
      label: "Action Items Extracted",
      value: String(totalActions),
      icon: CheckSquare,
    },
    { label: "Open Action Items", value: String(openActions), icon: Mic },
  ];

  return (
    <AuthenticatedShell>
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-zinc-800 pb-7">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">Workspace overview</p>
            <h1 className="text-4xl font-semibold tracking-[-0.04em]">Your meetings</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Overview of your captured conversations, decisions, and open tasks.
            </p>
          </div>
          <Link href="/sessions/new">
            <Button>
              <Plus className="h-4 w-4" />
              New Session
            </Button>
          </Link>
        </div>

        <form action="/search" method="GET" className="flex gap-2 max-w-xl">
          <Input
            name="q"
            placeholder="Search across all meetings by meaning..."
          />
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" />
            Search
          </Button>
        </form>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label} className="bg-zinc-900/50">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardDescription>{stat.label}</CardDescription>
                  <Icon className="h-4 w-4 text-zinc-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-semibold tracking-tight">{stat.value}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent Sessions</CardTitle>
            <CardDescription>
              Click any session to continue live transcription or review saved
              transcripts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!user ? (
              <div className="py-10 text-center text-sm text-zinc-400 space-y-3">
                <p>Sign in to view and record your meeting sessions.</p>
                <Link href="/login">
                  <Button variant="outline" size="sm">
                    Sign in
                  </Button>
                </Link>
              </div>
            ) : sessions.length === 0 ? (
              <div className="py-10 text-center text-sm text-zinc-400 space-y-3">
                <p>No sessions recorded yet.</p>
                <Link href="/sessions/new">
                  <Button size="sm">
                    <Plus className="h-4 w-4" />
                    Start your first session
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-zinc-800/80">
                {sessions.map((session) => (
                  <Link
                    key={session.id}
                    href={`/sessions/${session.id}`}
                    className="group flex flex-wrap items-center justify-between gap-4 rounded-xl px-4 py-5 transition-colors hover:bg-zinc-800/50"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <span className="font-medium text-zinc-100">
                          {session.title}
                        </span>
                        <Badge
                          variant={
                            session.status === "LIVE"
                              ? "default"
                              : session.status === "READY"
                              ? "success"
                              : "warning"
                          }
                        >
                          {session.status}
                        </Badge>
                        <Badge variant="outline">
                          {session.type.replace("_", " ")}
                        </Badge>
                      </div>
                      <div className="text-xs text-zinc-400">
                        {formatDateTime(session.createdAt)} ·{" "}
                        {session._count.segments} segments
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-zinc-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AuthenticatedShell>
  );
}
