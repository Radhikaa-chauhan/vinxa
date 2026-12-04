export type AudioSourceMode = "mic" | "mic+tab";
export type AudioChunkSource = "mic" | "tab";

export interface AudioCaptureCallbacks {
  onChunk: (chunk: Blob, source: AudioChunkSource) => void;
  onLevel: (level: number) => void;
  onError: (message: string) => void;
}

function getPreferredMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
    return "audio/webm;codecs=opus";
  }
  if (MediaRecorder.isTypeSupported("audio/webm")) {
    return "audio/webm";
  }
  return "";
}

export class AudioCaptureController {
  private micStream: MediaStream | null = null;
  private tabStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micRecorder: MediaRecorder | null = null;
  private tabRecorder: MediaRecorder | null = null;
  private levelRafId: number | null = null;
  private lastLevelUpdate = 0;
  private lastLevel = -1;
  private isPaused = false;
  private callbacks: AudioCaptureCallbacks;

  constructor(callbacks: AudioCaptureCallbacks) {
    this.callbacks = callbacks;
  }

  async start(mode: AudioSourceMode = "mic"): Promise<{ hasTabAudio: boolean }> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices) {
      throw new Error("Audio capture is not supported in this browser.");
    }

    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow microphone access in your browser settings and try again."
          : err instanceof DOMException && err.name === "NotFoundError"
          ? "No microphone was found on this device."
          : "Unable to access microphone.";
      throw new Error(msg);
    }

    let hasTabAudio = false;

    if (mode === "mic+tab" && !navigator.mediaDevices.getDisplayMedia) {
      this.micStream.getTracks().forEach((track) => track.stop());
      this.micStream = null;
      throw new Error("This browser cannot share tab audio. Use a browser that supports tab audio sharing.");
    }

    if (mode === "mic+tab" && navigator.mediaDevices.getDisplayMedia) {
      try {
        this.tabStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        hasTabAudio = this.tabStream.getAudioTracks().length > 0;
        if (!hasTabAudio) {
          this.tabStream.getTracks().forEach((track) => track.stop());
          this.tabStream = null;
          throw new Error("No tab audio was shared. Select a browser tab and enable Share tab audio.");
        }
      } catch (error) {
        this.micStream.getTracks().forEach((track) => track.stop());
        this.micStream = null;
        throw error instanceof Error ? error : new Error("Tab sharing was cancelled.");
      }
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    this.audioContext = new AudioCtx();
    const micSource = this.audioContext.createMediaStreamSource(this.micStream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    micSource.connect(this.analyser);

    const mimeType = getPreferredMimeType();

    // Keep Mic and Tab in separate MediaRecorders so Mic is 100% the signed-in user
    // and Tab audio is diarized independently for remote Meet participants.
    this.micRecorder = mimeType
      ? new MediaRecorder(this.micStream, { mimeType })
      : new MediaRecorder(this.micStream);

    this.micRecorder.ondataavailable = (event) => {
      if (!this.isPaused && event.data && event.data.size > 0) {
        this.callbacks.onChunk(event.data, "mic");
      }
    };
    this.micRecorder.onerror = () => {
      this.callbacks.onError("Microphone recorder encountered an error.");
    };

    this.isPaused = false;

    if (hasTabAudio && this.tabStream) {
      const tabAudioOnly = new MediaStream(this.tabStream.getAudioTracks());
      this.tabRecorder = mimeType
        ? new MediaRecorder(tabAudioOnly, { mimeType })
        : new MediaRecorder(tabAudioOnly);

      this.tabRecorder.ondataavailable = (event) => {
        if (!this.isPaused && event.data && event.data.size > 0) {
          this.callbacks.onChunk(event.data, "tab");
        }
      };
      this.tabRecorder.onerror = () => {
        this.callbacks.onError("Meeting tab audio recorder encountered an error.");
      };
    }

    return { hasTabAudio };
  }

  beginStreaming(): void {
    if (!this.micRecorder) throw new Error("Microphone capture is not ready.");
    this.micRecorder.start(250);
    this.tabRecorder?.start(250);
    this.startLevelMeter();
  }

  pause(): void {
    this.isPaused = true;
    if (this.micRecorder?.state === "recording") {
      this.micRecorder.pause();
    }
    if (this.tabRecorder?.state === "recording") {
      this.tabRecorder.pause();
    }
    this.callbacks.onLevel(0);
  }

  resume(): void {
    this.isPaused = false;
    if (this.micRecorder?.state === "paused") {
      this.micRecorder.resume();
    }
    if (this.tabRecorder?.state === "paused") {
      this.tabRecorder.resume();
    }
  }

  stop(): void {
    this.isPaused = false;
    if (this.levelRafId !== null) {
      cancelAnimationFrame(this.levelRafId);
      this.levelRafId = null;
    }

    for (const rec of [this.micRecorder, this.tabRecorder]) {
      if (rec && rec.state !== "inactive") {
        try {
          rec.stop();
        } catch {
          // ignore stop race
        }
      }
    }
    this.micRecorder = null;
    this.tabRecorder = null;

    this.micStream?.getTracks().forEach((t) => t.stop());
    this.tabStream?.getTracks().forEach((t) => t.stop());
    this.micStream = null;
    this.tabStream = null;

    if (this.audioContext && this.audioContext.state !== "closed") {
      void this.audioContext.close();
    }
    this.audioContext = null;
    this.analyser = null;
    this.callbacks.onLevel(0);
  }

  private startLevelMeter(): void {
    if (!this.analyser) return;
    const data = new Uint8Array(this.analyser.frequencyBinCount);

    const tick = () => {
      if (!this.analyser) return;
      if (!this.isPaused) {
        this.analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const normalized = (data[i] - 128) / 128;
          sum += normalized * normalized;
        }
        const rms = Math.sqrt(sum / data.length);
        const level = Math.min(100, Math.round(rms * 240));
        const now = performance.now();
        if (now - this.lastLevelUpdate >= 100 && level !== this.lastLevel) {
          this.lastLevelUpdate = now;
          this.lastLevel = level;
          this.callbacks.onLevel(level);
        }
      }
      this.levelRafId = requestAnimationFrame(tick);
    };

    this.levelRafId = requestAnimationFrame(tick);
  }
}
