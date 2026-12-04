import { after, NextRequest, NextResponse } from "next/server";
import { verifyRecallSignature } from "@/lib/meeting-bots/recall-signature";
import { prisma } from "@/lib/db/prisma";
import { getMeetingBotProvider } from "@/lib/meeting-bots";
import { processMeetingBotRecording } from "@/lib/meeting-bots/process-recording";
import { fetchWithRetry, mapRecallStatus } from "@/lib/meeting-bots/lifecycle";

function eventBotId(payload: Record<string, unknown>) {
  const data = (payload.data ?? payload) as Record<string, unknown>;
  const bot = (data.bot ?? {}) as Record<string, unknown>;
  return typeof data.bot_id === "string" ? data.bot_id : typeof bot.id === "string" ? bot.id : typeof payload.bot_id === "string" ? payload.bot_id : null;
}

export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!verifyRecallSignature(raw, request.headers)) return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  const payload = JSON.parse(raw) as Record<string, unknown>;
  const eventId = request.headers.get("webhook-id") ?? (typeof payload.id === "string" ? payload.id : null);
  const eventType = typeof payload.event === "string" ? payload.event : typeof payload.type === "string" ? payload.type : "unknown";
  const providerBotId = eventBotId(payload);
  if (!eventId || !providerBotId) return NextResponse.json({ received: true });
  const botSession = await prisma.meetingBotSession.findFirst({ where: { providerBotId } });
  if (!botSession) return NextResponse.json({ received: true });
  try { await prisma.meetingBotEvent.create({ data: { id: eventId, botSessionId: botSession.id, eventType, payload: payload as never } }); } catch { return NextResponse.json({ received: true, duplicate: true }); }
  after(async () => {
    const lower = eventType.toLowerCase();
    const eventData = (payload.data ?? {}) as Record<string, unknown>;
    const eventStatus = (eventData.status ?? {}) as Record<string, unknown>;
    const statusCode = typeof eventStatus.code === "string" ? eventStatus.code.toLowerCase() : "";
    if (lower.includes("recording") && lower.includes("done")) {
      await prisma.meetingBotSession.update({ where: { id: botSession.id }, data: { status: "PROCESSING" } });
      try {
        if (botSession.recordingPath) return;
        let providerBot = await getMeetingBotProvider().getBot(providerBotId);
        let recordings = Array.isArray(providerBot.recordings) ? providerBot.recordings as Array<Record<string, unknown>> : [];
        let url: string | null = null;
        for (let attempt = 0; attempt < 4 && !url; attempt += 1) {
          const shortcut = recordings[0]?.media_shortcuts as Record<string, unknown> | undefined;
          const video = (shortcut?.video_mixed ?? shortcut?.video_mixed_mp4) as Record<string, unknown> | undefined;
          const data = video?.data as Record<string, unknown> | undefined;
          url = typeof data?.download_url === "string" ? data.download_url : null;
          if (!url && attempt < 3) {
            await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
            providerBot = await getMeetingBotProvider().getBot(providerBotId);
            recordings = Array.isArray(providerBot.recordings) ? providerBot.recordings as Array<Record<string, unknown>> : [];
          }
        }
        if (!url) throw new Error("Recall.ai recording URL was not available.");
        const media = await fetchWithRetry(url);
        await processMeetingBotRecording({ botSessionId: botSession.id, buffer: Buffer.from(await media.arrayBuffer()), filename: `${botSession.id}.mp4`, contentType: "video/mp4" });
        await prisma.meetingBotSession.update({ where: { id: botSession.id }, data: { status: "COMPLETED", recordingId: typeof recordings[0]?.id === "string" ? recordings[0].id : undefined } });
        await prisma.session.update({ where: { id: botSession.sessionId }, data: { status: "READY" } });
      } catch (error) {
        await prisma.meetingBotSession.update({ where: { id: botSession.id }, data: { status: "FAILED", failureReason: error instanceof Error ? error.message : "Failed to process recording." } });
        await prisma.session.update({ where: { id: botSession.sessionId }, data: { status: "FAILED" } });
      }
    }
    else {
      const next = mapRecallStatus(statusCode || lower);
      if (next) await prisma.meetingBotSession.update({ where: { id: botSession.id }, data: { status: next, ...(next === "RECORDING" ? { joinedAt: new Date() } : {}) } });
    }
  });
  return NextResponse.json({ received: true });
}
