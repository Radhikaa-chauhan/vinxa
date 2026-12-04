import { getServerEnv } from "@/lib/config/env";
import type { CreateBotInput, MeetingBotProvider, MeetingBotRecord } from "./types";

function apiUrl(path: string) {
  const env = getServerEnv();
  return `https://${env.RECALL_REGION}.recall.ai/api/v1${path}`;
}

async function recallFetch(path: string, init?: RequestInit) {
  const env = getServerEnv();
  if (!env.RECALL_API_KEY) throw new Error("Recall.ai is not configured. Set RECALL_API_KEY.");
  let lastStatus = 0;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(apiUrl(path), {
      ...init,
      headers: { Authorization: `Token ${env.RECALL_API_KEY}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    if (response.ok) return response;
    lastStatus = response.status;
    if (![408, 429, 500, 502, 503, 504].includes(response.status) || attempt === 2) break;
    const retryAfter = Number(response.headers.get("retry-after"));
    await new Promise((resolve) => setTimeout(resolve, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** attempt));
  }
  throw new Error(`Recall.ai request failed (HTTP ${lastStatus}).`);
}

export const recallProvider: MeetingBotProvider = {
  async createBot(input: CreateBotInput): Promise<MeetingBotRecord> {
    const env = getServerEnv();
    const realtimeUrl = env.RECALL_REALTIME_TRANSCRIPT_URL;
    const response = await recallFetch("/bot/", {
      method: "POST",
      body: JSON.stringify({
        meeting_url: input.meetingUrl,
        bot_name: input.botName,
        recording_config: {
          video_mixed_mp4: {},
          participant_events: {},
          ...(realtimeUrl
            ? {
                transcript: {
                  provider: { recallai_streaming: { mode: input.language === "multi" ? "prioritize_accuracy" : "prioritize_low_latency", language_code: input.language === "multi" ? "auto" : input.language ?? "en" } },
                  diarization: { use_separate_streams_when_available: true },
                },
                realtime_endpoints: [{ type: "webhook", url: realtimeUrl, events: ["transcript.partial_data", "transcript.data"] }],
              }
            : {}),
        },
        metadata: { vinxaSessionId: input.sessionId, vinxaUserId: input.userId },
      }),
    });
    const payload = (await response.json()) as Record<string, unknown>;
    const id = typeof payload.id === "string" ? payload.id : typeof payload.bot_id === "string" ? payload.bot_id : "";
    if (!id) throw new Error("Recall.ai did not return a bot id.");
    return { id, providerBotId: id, status: typeof payload.status === "string" ? payload.status : undefined, payload };
  },
  async stopBot(providerBotId: string) {
    try {
      await recallFetch(`/bot/${encodeURIComponent(providerBotId)}/`, { method: "DELETE" });
    } catch {
      await recallFetch(`/bot/${encodeURIComponent(providerBotId)}/leave_call/`, { method: "POST", body: JSON.stringify({}) });
    }
  },
  async getBot(providerBotId: string) {
    const response = await recallFetch(`/bot/${encodeURIComponent(providerBotId)}/`);
    return (await response.json()) as Record<string, unknown>;
  },
};
