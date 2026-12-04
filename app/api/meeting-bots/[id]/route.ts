import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { getMeetingBotProvider } from "@/lib/meeting-bots";
import { prisma } from "@/lib/db/prisma";
import { latestRecallStatus, mapRecallStatus } from "@/lib/meeting-bots/lifecycle";
import { reconcileMeetingBot } from "@/lib/meeting-bots/reconcile";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  let botSession = await prisma.meetingBotSession.findFirst({ where: { id, userId: auth.user.id }, include: { session: { select: { id: true, status: true } } } });
  if (!botSession) return NextResponse.json({ error: "Meeting bot session not found." }, { status: 404 });
  if (botSession.providerBotId && !["COMPLETED", "FAILED", "CANCELLED"].includes(botSession.status)) {
    try {
      await reconcileMeetingBot(botSession.id);
      const providerBot = await getMeetingBotProvider().getBot(botSession.providerBotId);
      const code = latestRecallStatus(providerBot);
      const next = mapRecallStatus(code);
      if (next && next !== botSession.status) {
        botSession = await prisma.meetingBotSession.update({ where: { id: botSession.id }, data: { status: next }, include: { session: { select: { id: true, status: true } } } });
      }
    } catch {
      // Keep the last known status when Recall is temporarily unavailable.
    }
  }
  return NextResponse.json({ botSession });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const botSession = await prisma.meetingBotSession.findFirst({ where: { id, userId: auth.user.id } });
  if (!botSession) return NextResponse.json({ error: "Meeting bot session not found." }, { status: 404 });
  if (!botSession.providerBotId || ["COMPLETED", "FAILED", "CANCELLED"].includes(botSession.status)) return NextResponse.json({ botSession });
  try {
    await getMeetingBotProvider().stopBot(botSession.providerBotId);
    const updated = await prisma.meetingBotSession.update({ where: { id: botSession.id }, data: { status: "STOPPING" } });
    return NextResponse.json({ botSession: updated });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to stop bot." }, { status: 502 }); }
}
