interface CaptionEvent {
  tStartMs?: number;
  segs?: { utf8?: string }[];
}

const lineSeconds = 30;

export function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(Math.floor(seconds % 60)).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

/** Turns YouTube's json3 captions into readable lines, each starting with its time in the video. */
export function captionsToText(json3: unknown): string {
  const { events = [] } = json3 as { events?: CaptionEvent[] };
  const lines: { start: number; words: string[] }[] = [];
  for (const event of events) {
    const words = (event.segs ?? [])
      .map((seg) => seg.utf8 ?? '')
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    if (!words) continue;
    const start = Math.floor((event.tStartMs ?? 0) / 1000);
    const current = lines.at(-1);
    if (current && start - current.start < lineSeconds) current.words.push(words);
    else lines.push({ start, words: [words] });
  }
  return lines.map(({ start, words }) => `[${formatTime(start)}] ${words.join(' ')}`).join('\n');
}
