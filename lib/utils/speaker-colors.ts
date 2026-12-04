const SPEAKER_COLORS = [
  "#fafafa",
  "#d4d4d8",
  "#a1a1aa",
  "#e4e4e7",
  "#71717a",
  "#c4c4c8",
  "#f4f4f5",
  "#8b8b92",
];

export function getSpeakerColor(index: number): string {
  return SPEAKER_COLORS[Math.abs(index) % SPEAKER_COLORS.length];
}
