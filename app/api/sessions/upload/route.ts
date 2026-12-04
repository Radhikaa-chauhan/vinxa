import { after, NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { getServerEnv, isSttConfigured } from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";
import { runPostSessionProcessing } from "@/lib/processing/orchestrator";
import { uploadPrivateAudio } from "@/lib/storage/audio";
import { getSpeakerColor } from "@/lib/utils/speaker-colors";
import { sessionTypeSchema } from "@/lib/validation/schemas";
import { RECORDING_CONSENT_STATEMENT } from "@/types/vinxa";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

interface DeepgramUtterance {
  start?: number;
  end?: number;
  confidence?: number;
  transcript?: string;
  speaker?: number;
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const formData = await request.formData();
  const file = formData.get("file");
  const title = String(formData.get("title") ?? "").trim();
  const typeRaw = String(formData.get("type") ?? "TEAM_MEETING");
  const language = String(formData.get("language") ?? "multi").trim() || "multi";
  const consentGiven = formData.get("consentGiven") === "true";

  if (!consentGiven) {
    return NextResponse.json(
      { error: "Recording consent must be confirmed before uploading audio." },
      { status: 400 }
    );
  }

  if (!title) {
    return NextResponse.json(
      { error: "Session title is required." },
      { status: 400 }
    );
  }

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "Please select an audio file to upload." },
      { status: 400 }
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "Audio file exceeds the 25 MB upload limit." },
      { status: 413 }
    );
  }

  const parsedType = sessionTypeSchema.safeParse(typeRaw);
  const type = parsedType.success ? parsedType.data : "TEAM_MEETING";

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const now = new Date();
  const session = await prisma.session.create({
    data: {
      userId: auth.user.id,
      title,
      type,
      language,
      status: "PROCESSING",
      consentGiven: true,
      consentAt: now,
      consentLogs: {
        create: {
          userId: auth.user.id,
          statementText: RECORDING_CONSENT_STATEMENT,
          acceptedAt: now,
        },
      },
    },
  });

  try {
    const audioPath = await uploadPrivateAudio({
      userId: auth.user.id,
      sessionId: session.id,
      filename: file.name || "recording.webm",
      contentType: file.type || "audio/webm",
      buffer,
    });

    if (audioPath) {
      await prisma.session.update({
        where: { id: session.id },
        data: { audioPath },
      });
    }

    // Transcribe uploaded file with Deepgram prerecorded API
    const env = getServerEnv();
    let utterances: DeepgramUtterance[] = [];

    if (isSttConfigured() && env.STT_PROVIDER === "deepgram") {
      const params = new URLSearchParams({
        model: "nova-3",
        language,
        diarize: "true",
        utterances: "true",
        smart_format: "true",
        punctuate: "true",
      });

      const dgRes = await fetch(
        `https://api.deepgram.com/v1/listen?${params.toString()}`,
        {
          method: "POST",
          headers: {
            Authorization: `Token ${env.STT_API_KEY}`,
            "Content-Type": file.type || "audio/webm",
          },
          body: buffer,
        }
      );

      if (!dgRes.ok) {
        throw new Error(`Deepgram transcription failed (HTTP ${dgRes.status}).`);
      }

      const dgJson = (await dgRes.json()) as {
        results?: {
          utterances?: DeepgramUtterance[];
          channels?: Array<{
            alternatives?: Array<{ transcript?: string; confidence?: number }>;
          }>;
        };
      };

      utterances = dgJson.results?.utterances ?? [];
      if (utterances.length === 0) {
        const fallbackText =
          dgJson.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim();
        if (fallbackText) {
          utterances = [
            {
              start: 0,
              end: 5,
              transcript: fallbackText,
              speaker: 0,
              confidence:
                dgJson.results?.channels?.[0]?.alternatives?.[0]?.confidence,
            },
          ];
        }
      }
    }

    if (utterances.length > 0) {
      const speakerMap = new Map<string, string>();
      const uniqueLabels = Array.from(
        new Set(
          utterances
            .filter((u) => u.transcript?.trim())
            .map((u) => `Speaker ${(u.speaker ?? 0) + 1}`)
        )
      );

      for (const label of uniqueLabels) {
        const sp = await prisma.speaker.upsert({
          where: { sessionId_label: { sessionId: session.id, label } },
          update: {},
          create: {
            sessionId: session.id,
            label,
            displayName: label,
            color: getSpeakerColor(speakerMap.size),
          },
        });
        speakerMap.set(label, sp.id);
      }

      const segmentRows = utterances
        .map((u, i) => {
          const text = u.transcript?.trim();
          if (!text) return null;
          const label = `Speaker ${(u.speaker ?? 0) + 1}`;
          return {
            sessionId: session.id,
            speakerId: speakerMap.get(label) ?? null,
            startMs: Math.max(0, Math.round((u.start ?? 0) * 1000)),
            endMs: Math.max(0, Math.round((u.end ?? 0) * 1000)),
            text,
            confidence: typeof u.confidence === "number" ? u.confidence : null,
            seq: i,
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);

      const lastEndSec = Math.ceil(utterances[utterances.length - 1]?.end ?? 1);

      await prisma.$transaction([
        ...(segmentRows.length > 0
          ? [prisma.transcriptSegment.createMany({ data: segmentRows })]
          : []),
        prisma.session.update({
          where: { id: session.id },
          data: {
            endedAt: new Date(),
            durationSec: Math.max(1, lastEndSec),
          },
        }),
      ]);
    }

    after(async () => {
      await runPostSessionProcessing(session.id, auth.user.id);
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    await prisma.session.update({
      where: { id: session.id },
      data: { status: "FAILED" },
    });

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to process uploaded audio.",
      },
      { status: 500 }
    );
  }
}
