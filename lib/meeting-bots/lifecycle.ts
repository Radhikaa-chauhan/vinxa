import type { MeetingBotStatus } from "@/lib/meeting-bots/types";

export function mapRecallStatus(code: string): MeetingBotStatus | null {
  const normalized = code.toLowerCase();
  if (normalized.includes("waiting") || normalized.includes("admission")) return "WAITING_FOR_ADMISSION";
  if (normalized.includes("recording") || normalized.includes("in_call")) return "RECORDING";
  if (normalized.includes("joining")) return "JOINING";
  if (normalized.includes("fatal") || normalized.includes("error")) return "FAILED";
  if (normalized.includes("call_ended") || normalized === "done") return "PROCESSING";
  return null;
}

export function latestRecallStatus(payload: Record<string, unknown>): string {
  const changes = Array.isArray(payload.status_changes)
    ? (payload.status_changes as Array<Record<string, unknown>>)
    : [];
  return String(changes.at(-1)?.code ?? "");
}

export async function fetchWithRetry(url: string, attempts = 4): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 750 * 2 ** attempt));
  }
  throw lastError instanceof Error ? lastError : new Error("Failed to fetch Recall artifact.");
}
