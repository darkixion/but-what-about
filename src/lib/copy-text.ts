import type { Argument, Source } from './schema.ts';

/** The answer as plain text, ready to paste into a chat or a comment. */
export function copyText(argument: Argument, sources: Record<string, Source>, pageUrl: string): string {
  const lines = new Map<string, string>();
  for (const { citations } of [...argument.rebuttals, argument.truePart]) {
    for (const { source: id, result, note } of citations) {
      const source = sources[id];
      // Someone may repeat this in public, so an unconfirmed source does not travel with it.
      if (!source || result === 'not-confirmed' || lines.has(id)) continue;
      const caveat = result === 'partly' ? ` (Partly supports: ${note})` : note ? ` (${note})` : '';
      lines.set(id, `${source.title} (${source.year}) ${source.url}${caveat}`);
    }
  }
  const parts = [`“${argument.claim}”`, argument.shortAnswer];
  if (lines.size > 0) parts.push(['Sources:', ...lines.values()].join('\n'));
  return [...parts, pageUrl].join('\n\n');
}
