import { getMeetingBotProvider } from "@/lib/meeting-bots";
import { fetchWithRetry, latestRecallStatus, mapRecallStatus } from "@/lib/meeting-bots/lifecycle";
import { processMeetingBotRecording } from "@/lib/meeting-bots/process-recording";
import { prisma } from "@/lib/db/prisma";

export async function reconcileMeetingBot(id: string) {
  const botSession = await prisma.meetingBotSession.findUnique({ where: { id } });
  if (!botSession?.providerBotId) return botSession;
  const providerBot = await getMeetingBotProvider().getBot(botSession.providerBotId);
  const code = latestRecallStatus(providerBot);
  const next = mapRecallStatus(code);
  // A completed Recall bot still needs its recording downloaded and sent
  // through VINXA's existing Deepgram pipeline. Do this before marking the
  // bot complete; otherwise the early status update skips transcription.
  if (code.toLowerCase() === "done" && !botSession.recordingPath && botSession.status !== "COMPLETED") {
    const recordings = Array.isArray(providerBot.recordings) ? providerBot.recordings as Array<Record<string, unknown>> : [];
    const shortcut = recordings[0]?.media_shortcuts as Record<string, unknown> | undefined;
    const video = (shortcut?.video_mixed ?? shortcut?.video_mixed_mp4) as Record<string, unknown> | undefined;
    const data = video?.data as Record<string, unknown> | undefined;
    const url = typeof data?.download_url === "string" ? data.download_url : null;
    if (url) {
      const response = await fetchWithRetry(url);
      await processMeetingBotRecording({ botSessionId: id, buffer: Buffer.from(await response.arrayBuffer()), filename: `${id}.mp4`, contentType: "video/mp4" });
      return prisma.meetingBotSession.update({ where: { id }, data: { status: "COMPLETED", recordingId: typeof recordings[0]?.id === "string" ? recordings[0].id : undefined } });
    }
  }
  if (next && next !== botSession.status && next !== "PROCESSING") {
    return prisma.meetingBotSession.update({ where: { id }, data: { status: next, ...(next === "RECORDING" ? { joinedAt: new Date() } : {}) } });
  }
  return botSession;
}
