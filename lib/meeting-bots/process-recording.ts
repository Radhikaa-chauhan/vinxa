import { getServerEnv, isSttConfigured } from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";
import { runPostSessionProcessing } from "@/lib/processing/orchestrator";
import { uploadPrivateAudio } from "@/lib/storage/audio";
import { getSpeakerColor } from "@/lib/utils/speaker-colors";
import { getMeetingBotProvider } from "@/lib/meeting-bots";

interface Utterance { start?: number; end?: number; confidence?: number; transcript?: string; speaker?: number }
interface SpeakerWindow { start_timestamp?: { relative?: number }; end_timestamp?: { relative?: number }; participant?: { id?: number; name?: string | null } }

export async function processMeetingBotRecording(input: { botSessionId: string; buffer: Buffer; filename: string; contentType: string }) {
  const botSession = await prisma.meetingBotSession.findUnique({ where: { id: input.botSessionId } });
  if (!botSession) throw new Error("Meeting bot session not found.");
  const session = await prisma.session.findUnique({ where: { id: botSession.sessionId } });
  if (!session) throw new Error("Meeting session not found.");
  const audioPath = await uploadPrivateAudio({ userId: session.userId, sessionId: session.id, filename: input.filename, contentType: input.contentType, buffer: input.buffer });
  const utterances: Utterance[] = [];
  let speakerTimeline: SpeakerWindow[] = [];
  if (botSession.providerBotId) {
    try {
      const providerBot = await getMeetingBotProvider().getBot(botSession.providerBotId);
      const recordings = Array.isArray(providerBot.recordings) ? providerBot.recordings as Array<Record<string, unknown>> : [];
      const shortcuts = recordings[0]?.media_shortcuts as Record<string, unknown> | undefined;
      const participantEvents = shortcuts?.participant_events as Record<string, unknown> | undefined;
      const data = participantEvents?.data as Record<string, unknown> | undefined;
      const timelineUrl = typeof data?.speaker_timeline_download_url === "string" ? data.speaker_timeline_download_url : null;
      if (timelineUrl) {
        const timelineResponse = await fetch(timelineUrl);
        if (timelineResponse.ok) {
          const timelinePayload = await timelineResponse.json();
          speakerTimeline = Array.isArray(timelinePayload)
            ? timelinePayload as SpeakerWindow[]
            : Array.isArray(timelinePayload?.speaker_timeline)
            ? timelinePayload.speaker_timeline as SpeakerWindow[]
            : [];
        }
      }
    } catch {
      // Deepgram machine diarization remains the safe fallback when participant metadata is unavailable.
    }
  }
  const env = getServerEnv();
  if (isSttConfigured() && env.STT_PROVIDER === "deepgram") {
    const params = new URLSearchParams({ model: "nova-3", language: session.language, diarize: "true", utterances: "true", smart_format: "true", punctuate: "true" });
    const response = await fetch(`https://api.deepgram.com/v1/listen?${params}`, { method: "POST", headers: { Authorization: `Token ${env.STT_API_KEY}`, "Content-Type": input.contentType }, body: input.buffer as unknown as BodyInit });
    if (!response.ok) throw new Error(`Deepgram transcription failed (HTTP ${response.status}).`);
    const json = (await response.json()) as { results?: { utterances?: Utterance[]; channels?: Array<{ alternatives?: Array<{ transcript?: string; confidence?: number }> }> } };
    utterances.push(...(json.results?.utterances ?? []));
    if (!utterances.length) { const alt = json.results?.channels?.[0]?.alternatives?.[0]; if (alt?.transcript?.trim()) utterances.push({ start: 0, end: 5, transcript: alt.transcript, speaker: 0, confidence: alt.confidence }); }
  }
  const deepgramSpeakerLabels = new Map<number, string>();
  const normalizeName = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, 80);
  const labelFor = (u: Utterance) => {
    const midpoint = ((u.start ?? 0) + (u.end ?? u.start ?? 0)) / 2;
    const match = speakerTimeline.find((window) => midpoint >= (window.start_timestamp?.relative ?? -Infinity) && midpoint <= (window.end_timestamp?.relative ?? Infinity));
    const participantName = match?.participant?.name ? normalizeName(match.participant.name) : "";
    if (typeof u.speaker === "number" && participantName && !deepgramSpeakerLabels.has(u.speaker)) deepgramSpeakerLabels.set(u.speaker, participantName);
    return participantName || (typeof u.speaker === "number" ? deepgramSpeakerLabels.get(u.speaker) : null) || `Speaker ${(u.speaker ?? 0) + 1}`;
  };
  const speakerMap = new Map<string, string>();
  const labels = Array.from(new Set(utterances.filter((u) => u.transcript?.trim()).map(labelFor)));
  for (const label of labels) { const speaker = await prisma.speaker.upsert({ where: { sessionId_label: { sessionId: session.id, label } }, update: {}, create: { sessionId: session.id, label, displayName: label, color: getSpeakerColor(speakerMap.size) } }); speakerMap.set(label, speaker.id); }
  const rows = utterances.map((u, i) => { const text = u.transcript?.trim(); if (!text) return null; const label = labelFor(u); return { sessionId: session.id, speakerId: speakerMap.get(label) ?? null, startMs: Math.max(0, Math.round((u.start ?? 0) * 1000)), endMs: Math.max(0, Math.round((u.end ?? 0) * 1000)), text, confidence: typeof u.confidence === "number" ? u.confidence : null, seq: i }; }).filter((row): row is NonNullable<typeof row> => row !== null);
  await prisma.$transaction([...(rows.length ? [prisma.transcriptSegment.createMany({ data: rows })] : []), prisma.session.update({ where: { id: session.id }, data: { status: "PROCESSING", audioPath: audioPath ?? undefined, endedAt: new Date(), durationSec: Math.max(1, Math.ceil(utterances[utterances.length - 1]?.end ?? 1)) } }), prisma.meetingBotSession.update({ where: { id: botSession.id }, data: { status: "PROCESSING", recordingPath: audioPath ?? undefined, endedAt: new Date() } })]);
  await runPostSessionProcessing(session.id, session.userId);
}
