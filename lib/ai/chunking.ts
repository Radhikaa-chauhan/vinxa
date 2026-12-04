import type { NormalizedUtterance } from "./normalize";

export interface TranscriptChunkInput {
  kind: "TRANSCRIPT";
  text: string;
  startMs: number;
  endMs: number;
  speakerLabel: string;
  segmentIds: string[];
}

const TARGET_WORDS_PER_CHUNK = 260;
const OVERLAP_WORDS = 45;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Splits normalized utterances into ~200–350 word overlapping chunks
 * while preserving speaker attribution, timestamps, and source segment IDs.
 */
export function buildTranscriptChunks(
  utterances: NormalizedUtterance[]
): TranscriptChunkInput[] {
  if (utterances.length === 0) return [];

  const chunks: TranscriptChunkInput[] = [];
  let buffer: NormalizedUtterance[] = [];
  let wordCount = 0;

  for (const utt of utterances) {
    const uttWords = countWords(utt.text);
    buffer.push(utt);
    wordCount += uttWords;

    if (wordCount >= TARGET_WORDS_PER_CHUNK) {
      chunks.push(flushChunk(buffer));

      // Keep trailing utterances up to OVERLAP_WORDS for continuity
      const overlap: NormalizedUtterance[] = [];
      let overlapWords = 0;
      for (let i = buffer.length - 1; i >= 0; i--) {
        const w = countWords(buffer[i].text);
        if (overlapWords + w > OVERLAP_WORDS && overlap.length > 0) break;
        overlap.unshift(buffer[i]);
        overlapWords += w;
      }
      buffer = overlap;
      wordCount = overlapWords;
    }
  }

  if (buffer.length > 0) {
    const lastChunk = flushChunk(buffer);
    const prev = chunks[chunks.length - 1];
    if (!prev || prev.text !== lastChunk.text) {
      chunks.push(lastChunk);
    }
  }

  return chunks;
}

function flushChunk(utterances: NormalizedUtterance[]): TranscriptChunkInput {
  const speakers = Array.from(new Set(utterances.map((u) => u.speakerLabel)));
  const segmentIds = utterances.flatMap((u) => u.segmentIds);
  const text = utterances
    .map((u) => `${u.speakerLabel}: ${u.text}`)
    .join("\n");

  return {
    kind: "TRANSCRIPT",
    text,
    startMs: utterances[0].startMs,
    endMs: utterances[utterances.length - 1].endMs,
    speakerLabel: speakers.join(", "),
    segmentIds,
  };
}
