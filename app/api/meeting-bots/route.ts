import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { getServerEnv } from "@/lib/config/env";
import { getMeetingBotProvider } from "@/lib/meeting-bots";
import { prisma } from "@/lib/db/prisma";
import { createSessionSchema, googleMeetUrlSchema } from "@/lib/validation/schemas";
import { RECORDING_CONSENT_STATEMENT } from "@/types/vinxa";

const ACTIVE = ["SCHEDULED", "JOINING", "WAITING_FOR_ADMISSION", "RECORDING", "STOPPING", "PROCESSING"] as const;

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;
  const sessions = await prisma.meetingBotSession.findMany({ where: { userId: auth.user.id }, orderBy: { createdAt: "desc" }, take: 20 });
  return NextResponse.json({ sessions });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => null);
  const parsed = createSessionSchema.extend({ meetingUrl: googleMeetUrlSchema }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  const env = getServerEnv();
  const existing = await prisma.meetingBotSession.findFirst({ where: { userId: auth.user.id, meetingUrl: parsed.data.meetingUrl, status: { in: [...ACTIVE] } } });
  if (existing) {
    if (existing.providerBotId) {
      try {
        const providerBot = await getMeetingBotProvider().getBot(existing.providerBotId);
        const changes = Array.isArray(providerBot.status_changes) ? providerBot.status_changes as Array<Record<string, unknown>> : [];
        const latest = String(changes.at(-1)?.code ?? "").toLowerCase();
        if (["done", "call_ended", "fatal", "error"].some((code) => latest.includes(code))) {
          const terminal = latest.includes("fatal") || latest.includes("error") ? "FAILED" : "CANCELLED";
          const closed = await prisma.meetingBotSession.update({ where: { id: existing.id }, data: { status: terminal, failureReason: terminal === "FAILED" ? "Recall.ai reported that the previous bot failed." : null } });
          return NextResponse.json({ error: "The previous bot session has ended. You can start a new bot now.", botSession: closed }, { status: 409 });
        }
      } catch {
        // Keep the database lock when the provider cannot be reached.
      }
    }
    return NextResponse.json({ error: "A bot is already active for this meeting. Open the existing session or admit the bot in Google Meet.", botSession: existing }, { status: 409 });
  }
  const now = new Date();
  const session = await prisma.session.create({ data: { userId: auth.user.id, title: parsed.data.title, type: parsed.data.type, language: parsed.data.language, status: "LIVE", consentGiven: true, consentAt: now, consentLogs: { create: { userId: auth.user.id, statementText: parsed.data.consentStatement || RECORDING_CONSENT_STATEMENT, acceptedAt: now } } } });
  const botSession = await prisma.meetingBotSession.create({ data: { sessionId: session.id, userId: auth.user.id, meetingUrl: parsed.data.meetingUrl, botName: env.RECALL_BOT_NAME } });
  try {
    const bot = await getMeetingBotProvider().createBot({ meetingUrl: parsed.data.meetingUrl, botName: env.RECALL_BOT_NAME, sessionId: session.id, userId: auth.user.id, language: parsed.data.language });
    const updated = await prisma.meetingBotSession.update({ where: { id: botSession.id }, data: { status: "JOINING", providerBotId: bot.providerBotId, providerPayload: bot.payload as object } });
    return NextResponse.json({ session, botSession: updated }, { status: 201 });
  } catch (error) {
    await prisma.$transaction([prisma.meetingBotSession.update({ where: { id: botSession.id }, data: { status: "FAILED", failureReason: error instanceof Error ? error.message : "Failed to create bot." } }), prisma.session.update({ where: { id: session.id }, data: { status: "FAILED" } })]);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to start meeting bot." }, { status: 502 });
  }
}
