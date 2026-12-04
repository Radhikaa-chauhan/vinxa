import type {
  SttCredentialOptions,
  SttCredentials,
  SttProvider,
} from "./types";

const TOKEN_TTL_SECONDS = 3600;

/**
 * Deepgram live streaming STT adapter supporting Nova-3 multilingual (English/Hindi/Hinglish),
 * speaker diarization, interim results, and short-lived temporary token issuance.
 */
export class DeepgramSttProvider implements SttProvider {
  readonly name = "deepgram";
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async issueTemporaryCredentials(
    options: SttCredentialOptions
  ): Promise<SttCredentials> {
    const language = options.language || "multi";
    const diarize = options.diarize ?? true;
    const model = "nova-3";
    const expiresAt = new Date(Date.now() + TOKEN_TTL_SECONDS * 1000).toISOString();

    let token = "";

    // Deepgram's `/v1/auth/grant` issues short-lived JWTs for browser WebSockets (`bearer` subprotocol).
    const response = await fetch("https://api.deepgram.com/v1/auth/grant", {
      method: "POST",
      headers: {
        Authorization: `Token ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl_seconds: TOKEN_TTL_SECONDS }),
    });

    if (response.ok) {
      const payload = (await response.json()) as { access_token?: string };
      if (payload.access_token) {
        token = payload.access_token;
      }
    }

    if (!response.ok || !token) {
      throw new Error(
        `Deepgram temporary token grant failed (${response.status}). Check STT_API_KEY permissions.`
      );
    }

    const params = new URLSearchParams({
      model,
      language,
      diarize: String(diarize),
      interim_results: "true",
      punctuate: "true",
      smart_format: "true",
      endpointing: "300",
      utterance_end_ms: "1000",
      keyterm: "Vinxa",
    });

    return {
      provider: "deepgram",
      websocketUrl: `wss://api.deepgram.com/v1/listen?${params.toString()}`,
      token,
      expiresAt,
      model,
      language,
      diarize,
    };
  }

  async healthCheck(): Promise<{ ok: boolean; message: string }> {
    try {
      const response = await fetch("https://api.deepgram.com/v1/projects", {
        headers: {
          Authorization: `Token ${this.apiKey}`,
        },
      });
      if (!response.ok) {
        return {
          ok: false,
          message: `Deepgram API returned HTTP ${response.status}`,
        };
      }
      return { ok: true, message: "Deepgram API reachable" };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Deepgram check failed",
      };
    }
  }
}
