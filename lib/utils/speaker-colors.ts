const SPEAKER_COLORS = [
  "#818cf8", // indigo
  "#34d399", // emerald
  "#fbbf24", // amber
  "#f472b6", // pink
  "#38bdf8", // sky
  "#a78bfa", // violet
  "#fb7185", // rose
  "#2dd4bf", // teal
];

export function getSpeakerColor(index: number): string {
  return SPEAKER_COLORS[Math.abs(index) % SPEAKER_COLORS.length];
}
