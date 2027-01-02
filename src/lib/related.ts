import type { Argument } from './schema.ts';
import { sameSpelling } from './spelling.ts';

type Claim = Pick<Argument, 'claim' | 'aka' | 'aspects' | 'related'>;

const shown = 3;
/** Sharing a topic says as much as sharing a fairly unusual word. */
const sameTopic = 3;
/** Words in nearly every claim, or that join other words together. */
const empty = new Set(
  `a about all an and are as at be but by can cant do does dont eat eating for from get good has have how i if in is isnt
  it its just me more my need no not of on or people so that the their them they this to up vegan vegans veganism we what
  why with you your youre`.split(/\s+/),
);

const wordsIn = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1 && !empty.has(word))
    .map((word) => sameSpelling(word).replace(/(?<=\w{3})s$/, ''));

/** For each claim, the others that someone asking about it is likely to ask about next. */
export function findRelated(all: Record<string, Claim>): Record<string, string[]> {
  const entries = Object.entries(all).map(([id, { claim, aka, aspects, related }]) => ({
    id,
    related,
    aspects: new Set(aspects),
    title: new Set(wordsIn(claim)),
    words: new Set(wordsIn([claim, ...aka].join(' '))),
  }));
  const claimsWith = new Map<string, number>();
  for (const { words } of entries) for (const word of words) claimsWith.set(word, (claimsWith.get(word) ?? 0) + 1);
  // A word found in few claims says more about them than one found in many.
  const weight = (word: string) => Math.log(entries.length / claimsWith.get(word)!);

  return Object.fromEntries(
    entries.map((one) => {
      if (one.related) return [one.id, one.related];
      const scored = entries.flatMap((other) => {
        if (other === one) return [];
        const shared = [...one.words].filter((word) => other.words.has(word));
        const topics = [...one.aspects].filter((aspect) => other.aspects.has(aspect)).length;
        // Without a topic in common, one shared word is usually a coincidence.
        if (!topics && shared.length < 2) return [];
        const score =
          topics * sameTopic +
          shared.reduce((sum, word) => sum + weight(word) * (one.title.has(word) || other.title.has(word) ? 2 : 1), 0);
        return [{ id: other.id, score }];
      });
      return [one.id, scored.toSorted((a, b) => b.score - a.score).slice(0, shown).map(({ id }) => id)];
    }),
  );
}
