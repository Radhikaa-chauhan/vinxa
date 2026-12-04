import type { SttCredentials } from "@/lib/ai/providers/types";

export interface LiveTranscriptEvent {
  text: string;
  isFinal: boolean;
  speakerLabel: string;
  startMs: number;
  endMs: number;
  confidence: number | null;
}

export interface StreamingSttCallbacks {
  onTranscript: (event: LiveTranscriptEvent) => void;
  onStatusChange: (status: "connecting" | "connected" | "reconnecting" | "closed") => void;
  onError: (message: string) => void;
  speakerPrefix?: string;
  fixedSpeakerLabel?: string;
}

interface DeepgramWord {
  word?: string;
  speaker?: number;
  start?: number;
  end?: number;
}

interface DeepgramResultMessage {
  type?: string;
  message?: string;
  description?: string;
  is_final?: boolean;
  start?: number;
  duration?: number;
  channel?: {
    alternatives?: Array<{
      transcript?: string;
      confidence?: number;
      words?: DeepgramWord[];
    }>;
  };
}

function resolveDominantSpeaker(
  words: DeepgramWord[] | undefined,
  speakerPrefix = "Speaker",
  fixedSpeakerLabel?: string
): string {
  if (fixedSpeakerLabel) {
    return fixedSpeakerLabel;
  }

  if (!words || words.length === 0) {
    return `${speakerPrefix} 1`;
  }

  const counts = new Map<number, number>();
  for (const w of words) {
    if (typeof w.speaker === "number") {
      counts.set(w.speaker, (counts.get(w.speaker) ?? 0) + 1);
    }
  }

  if (counts.size === 0) {
    return `${speakerPrefix} 1`;
  }

  let bestSpeaker = 0;
  let bestCount = -1;
  for (const [speakerIdx, count] of counts.entries()) {
    if (count > bestCount) {
      bestSpeaker = speakerIdx;
      bestCount = count;
    }
  }

  return `${speakerPrefix} ${bestSpeaker + 1}`;
}

/**
 * Manages a live WebSocket connection to Deepgram (or local mock mode)
 * with KeepAlive heartbeats, interim/final parsing, and bounded reconnects.
 */
export class StreamingSttClient {
  private ws: WebSocket | null = null;
  private keepAliveTimer: ReturnType<typeof setInterval> | null = null;
  private pendingChunks: Blob[] = [];
  private closedByUser = false;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 3;
  private credentials: SttCredentials | null = null;
  private refreshCredentials: (() => Promise<SttCredentials>) | null = null;
  private callbacks: StreamingSttCallbacks;

  constructor(callbacks: StreamingSttCallbacks) {
    this.callbacks = callbacks;
  }

  async connect(
    credentials: SttCredentials,
    refreshCredentials?: () => Promise<SttCredentials>
  ): Promise<void> {
    this.credentials = credentials;
    this.refreshCredentials = refreshCredentials ?? null;
    this.closedByUser = false;
    this.reconnectAttempts = 0;

    if (credentials.provider === "mock") {
      throw new Error(
        "Live transcription is unavailable because STT is using mock mode. Configure a valid Deepgram STT_API_KEY and restart the server."
      );
    }

    await this.openSocket(credentials);
  }

  private openSocket(credentials: SttCredentials): Promise<void> {
    return new Promise((resolve, reject) => {
      this.callbacks.onStatusChange(
        this.reconnectAttempts > 0 ? "reconnecting" : "connecting"
      );

      const socket = new WebSocket(credentials.websocketUrl, [
        "bearer",
        credentials.token,
      ]);
      this.ws = socket;

      let settled = false;

      socket.onopen = () => {
        settled = true;
        this.reconnectAttempts = 0;
        this.callbacks.onStatusChange("connected");
        this.startKeepAlive();
        this.flushPendingChunks();
        resolve();
      };

      socket.onmessage = (event) => {
        if (typeof event.data !== "string") return;
        try {
          const payload = JSON.parse(event.data) as DeepgramResultMessage;
          if (payload.type === "Error") {
            this.callbacks.onError(payload.message || payload.description || "Deepgram rejected the audio stream.");
            return;
          }
          const alt = payload.channel?.alternatives?.[0];
          const text = alt?.transcript?.trim() ?? "";
          if (!text) return;

          const startSec = payload.start ?? 0;
          const durationSec = payload.duration ?? 0;

          this.callbacks.onTranscript({
            text,
            isFinal: Boolean(payload.is_final),
            speakerLabel: resolveDominantSpeaker(
              alt?.words,
              this.callbacks.speakerPrefix ?? "Speaker",
              this.callbacks.fixedSpeakerLabel
            ),
            startMs: Math.max(0, Math.round(startSec * 1000)),
            endMs: Math.max(0, Math.round((startSec + durationSec) * 1000)),
            confidence:
              typeof alt?.confidence === "number" ? alt.confidence : null,
          });
        } catch {
          // Ignore non-JSON control messages
        }
      };

      socket.onerror = () => {
        this.callbacks.onError("Live transcription WebSocket error. Check browser console and network access to api.deepgram.com.");
        if (!settled) {
          settled = true;
          reject(
            new Error(
              "Could not establish live transcription WebSocket connection."
            )
          );
        }
      };

      socket.onclose = () => {
        this.stopKeepAlive();
        if (this.closedByUser) {
          this.callbacks.onStatusChange("closed");
          return;
        }
        if (!settled) {
          settled = true;
          reject(new Error("Deepgram closed the live transcription connection before it was ready."));
        }
        void this.tryReconnect();
      };
    });
  }

  sendAudio(chunk: Blob): void {
    if (this.credentials?.provider === "mock") {
      return;
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      // MediaRecorder emits WebM/Opus chunks; Deepgram must be told their encoding.
      this.ws.send(chunk);
      return;
    }

    // Buffer unsent chunks briefly during reconnects (bounded to ~30s)
    if (this.pendingChunks.length < 120) {
      this.pendingChunks.push(chunk);
    }
  }

  disconnect(): void {
    this.closedByUser = true;
    this.stopKeepAlive();
    this.pendingChunks = [];

    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({ type: "CloseStream" }));
        } catch {
          // ignore
        }
      }
      this.ws.close();
      this.ws = null;
    }
    this.callbacks.onStatusChange("closed");
  }

  private flushPendingChunks(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    while (this.pendingChunks.length > 0) {
      const next = this.pendingChunks.shift();
      if (next) {
        this.ws.send(next);
      }
    }
  }

  private startKeepAlive(): void {
    this.stopKeepAlive();
    this.keepAliveTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: "KeepAlive" }));
      }
    }, 8000);
  }

  private stopKeepAlive(): void {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  private async tryReconnect(): Promise<void> {
    if (this.closedByUser || this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.callbacks.onStatusChange("closed");
      this.callbacks.onError(
        "Live transcription connection dropped. Already saved transcript segments remain safe."
      );
      return;
    }

    this.reconnectAttempts += 1;
    this.callbacks.onStatusChange("reconnecting");

    try {
      const creds = this.refreshCredentials
        ? await this.refreshCredentials()
        : this.credentials;
      if (!creds) throw new Error("Missing STT credentials for reconnect.");
      this.credentials = creds;
      await this.openSocket(creds);
    } catch {
      setTimeout(() => {
        if (!this.closedByUser) {
          void this.tryReconnect();
        }
      }, 1500 * this.reconnectAttempts);
    }
  }
}
