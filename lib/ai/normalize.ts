export interface RawSegmentForNormalization {
  id: string;
  speakerId: string | null;
  speakerLabel: string;
  startMs: number;
  endMs: number;
  text: string;
  seq: number;
}

export interface NormalizedUtterance {
  primarySegmentId: string;
  segmentIds: string[];
  speakerId: string | null;
  speakerLabel: string;
  startMs: number;
  endMs: number;
  text: string;
}

const MAX_MERGE_GAP_MS = 2500;

/**
 * Merges consecutive segments from the same speaker separated by a short pause
 * while preserving timestamps, speaker IDs, and all underlying segment IDs.
 */
export function normalizeTranscriptSegments(
  segments: RawSegmentForNormalization[]
): NormalizedUtterance[] {
  const ordered = [...segments].sort((a, b) => a.seq - b.seq);
  const utterances: NormalizedUtterance[] = [];

  for (const seg of ordered) {
    const cleanText = seg.text.trim();
    if (!cleanText) continue;

    const prev = utterances[utterances.length - 1];
    const sameSpeaker =
      prev &&
      ((prev.speakerId && prev.speakerId === seg.speakerId) ||
        (!prev.speakerId && prev.speakerLabel === seg.speakerLabel));
    const withinGap = prev && seg.startMs - prev.endMs <= MAX_MERGE_GAP_MS;

    if (prev && sameSpeaker && withinGap) {
      prev.endMs = Math.max(prev.endMs, seg.endMs);
      prev.text = `${prev.text} ${cleanText}`;
      prev.segmentIds.push(seg.id);
    } else {
      utterances.push({
        primarySegmentId: seg.id,
        segmentIds: [seg.id],
        speakerId: seg.speakerId,
        speakerLabel: seg.speakerLabel,
        startMs: seg.startMs,
        endMs: seg.endMs,
        text: cleanText,
      });
    }
  }

  return utterances;
}

/**
 * Splits normalized utterances into time-bounded sections (~12 minutes each)
 * for hierarchical summarization on long meetings.
 */
export function splitIntoTimeSections(
  utterances: NormalizedUtterance[],
  sectionDurationMs = 12 * 60 * 1000
): NormalizedUtterance[][] {
  if (utterances.length === 0) return [];

  const sections: NormalizedUtterance[][] = [];
  let currentSection: NormalizedUtterance[] = [];
  let sectionStartMs = utterances[0].startMs;

  for (const utt of utterances) {
    if (
      currentSection.length > 0 &&
      utt.startMs - sectionStartMs >= sectionDurationMs
    ) {
      sections.push(currentSection);
      currentSection = [utt];
      sectionStartMs = utt.startMs;
    } else {
      currentSection.push(utt);
    }
  }

  if (currentSection.length > 0) {
    sections.push(currentSection);
  }

  return sections;
}
