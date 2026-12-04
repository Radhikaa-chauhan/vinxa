import { NextRequest, NextResponse } from "next/server";
import { getSttProvider } from "@/lib/ai/providers";
import {
  requireAuthenticatedUser,
  requireOwnedSession,
} from "@/lib/api/auth-guard";
import { sttTokenRequestSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = sttTokenRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const session = await requireOwnedSession(parsed.data.sessionId, auth.user.id);
  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  if (!session.consentGiven || !session.consentAt) {
    return NextResponse.json(
      { error: "Recording consent has not been recorded for this session." },
      { status: 403 }
    );
  }

  if (session.status !== "LIVE") {
    return NextResponse.json(
      { error: "Cannot issue STT credentials for a closed session." },
      { status: 409 }
    );
  }

  try {
    const sttProvider = getSttProvider();
    const credentials = await sttProvider.issueTemporaryCredentials({
      sessionId: session.id,
      userId: auth.user.id,
      language: parsed.data.language ?? session.language,
      diarize: parsed.data.diarize ?? true,
    });

    return NextResponse.json({ credentials });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to issue temporary STT credentials.",
      },
      { status: 502 }
    );
  }
}
