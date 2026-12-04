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

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = isDatabaseConfigured() ? await getAuthenticatedUser() : null;

  const sessions = user
    ? await prisma.session.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          _count: {
            select: {
              segments: true,
              decisions: true,
              actionItems: true,
            },
          },
        },
      })
    : [];

  const [totalSessions, totalDurationAgg, totalActions, openActions] = user
    ? await Promise.all([
        prisma.session.count({ where: { userId: user.id } }),
        prisma.session.aggregate({
          where: { userId: user.id },
          _sum: { durationSec: true },
        }),
        prisma.actionItem.count({
          where: { session: { userId: user.id } },
        }),
        prisma.actionItem.count({
          where: { session: { userId: user.id }, status: "OPEN" },
        }),
      ])
    : [0, { _sum: { durationSec: 0 } }, 0, 0];

  const hoursProcessed = (
    (totalDurationAgg._sum.durationSec ?? 0) / 3600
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-sm text-slate-400">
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
              <Card key={stat.label}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardDescription>{stat.label}</CardDescription>
                  <Icon className="h-4 w-4 text-slate-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stat.value}</div>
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
              <div className="py-10 text-center text-sm text-slate-400 space-y-3">
                <p>Sign in to view and record your meeting sessions.</p>
                <Link href="/login">
                  <Button variant="outline" size="sm">
                    Sign in
                  </Button>
                </Link>
              </div>
            ) : sessions.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400 space-y-3">
                <p>No sessions recorded yet.</p>
                <Link href="/sessions/new">
                  <Button size="sm">
                    <Plus className="h-4 w-4" />
                    Start your first session
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {sessions.map((session) => (
                  <Link
                    key={session.id}
                    href={`/sessions/${session.id}`}
                    className="flex flex-wrap items-center justify-between gap-4 py-4 px-2 rounded-lg hover:bg-slate-900/70 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <span className="font-medium text-slate-100">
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
                      <div className="text-xs text-slate-400">
                        {new Date(session.createdAt).toLocaleString()} ·{" "}
                        {session._count.segments} segments
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500" />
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
