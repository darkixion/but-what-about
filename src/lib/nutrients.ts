import type { Argument } from './schema.ts';

export interface NutrientFood {
  name: string;
  serving: string;
  grams: number;
  /** In one serving, in the nutrient's unit. */
  amount: number;
}

interface Nutrient {
  id: string;
  /** As it appears in the heading of its list. */
  name: string;
  /** Its name in the VeganNutrients table. */
  column: string;
  unit: string;
  /** How the answers refer to it. */
  words: RegExp;
  /** What the NHS says an adult needs. */
  need?: string;
  note?: string;
}

/**
 * The nutrients whose names open a list of foods. Vitamin B12, vitamin D and iodine are missing on purpose: hardly any
 * plant food is a dependable source of them, so a list would mislead.
 */
export const nutrients = [
  {
    id: 'iron',
    name: 'Iron',
    column: 'fe',
    unit: 'mg',
    words: /(?<!\b(?:haem|heme) )\biron\b/i,
    need: '8.7 mg a day, or 14.8 mg for women aged 19 to 49',
    note: 'The body takes in less iron from plants than from meat. Eating something with vitamin C at the same meal helps.',
  },
  {
    id: 'protein',
    name: 'Protein',
    column: 'protein',
    unit: 'g',
    words: /(?<!\b(?:animal|whey|milk|meat|dairy|pea|egg) )\bprotein\b(?! (?:powder|supplement|shake|that holds))/i,
  },
  {
    id: 'calcium',
    name: 'Calcium',
    column: 'ca',
    unit: 'mg',
    words: /\bcalcium\b(?! oxalate)/i,
    need: '700 mg a day',
    note: "The tofu figure is for tofu that's set with calcium, so check the label. Fortified plant milks are a good source too. Spinach is left out, because the body takes in very little of its calcium.",
  },
  {
    id: 'zinc',
    name: 'Zinc',
    column: 'zn',
    unit: 'mg',
    words: /\bzinc\b/i,
    need: '9.5 mg a day for men and 7 mg for women',
  },
  {
    id: 'selenium',
    name: 'Selenium',
    column: 'se',
    unit: 'µg',
    words: /\bselenium\b/i,
    need: '75 µg a day for men and 60 µg for women',
    note: 'These are American figures. Crops grown in UK and European soil usually have less. Brazil nuts vary a lot, and too much selenium is harmful, so keep to two or three a day.',
  },
  {
    id: 'omega-3',
    name: 'Omega-3 (ALA)',
    column: 'ala',
    unit: 'g',
    words: /\bomega-3\b|\bALA\b/,
    note: 'ALA is the kind of omega-3 found in plants. The body turns only a little of it into EPA and DHA, the kinds in fish and algae.',
  },
  {
    id: 'fibre',
    name: 'Fibre',
    column: 'fiber',
    unit: 'g',
    words: /\bfibre\b/i,
    need: '30 g a day',
  },
  {
    id: 'magnesium',
    name: 'Magnesium',
    column: 'mg',
    unit: 'mg',
    words: /\bmagnesium\b/i,
    need: '300 mg a day for men and 270 mg for women',
  },
  {
    id: 'folate',
    name: 'Folate',
    column: 'b9',
    unit: 'µg',
    words: /\bfolate\b/i,
    need: '200 µg a day',
  },
  {
    id: 'riboflavin',
    name: 'Riboflavin (vitamin B2)',
    column: 'b2',
    unit: 'mg',
    words: /\briboflavin\b|\b(?:vitamin )?B2\b/i,
    need: '1.3 mg a day for men and 1.1 mg for women',
  },
  {
    id: 'vitamin-a',
    name: 'Vitamin A',
    column: 'vita',
    unit: 'µg',
    words: /\bvitamin A\b|\bbeta-carotene\b/,
    need: '700 µg a day for men and 600 µg for women',
    note: 'Plants contain carotenes, which the body turns into vitamin A. The figures allow for how much is lost on the way.',
  },
  {
    id: 'vitamin-c',
    name: 'Vitamin C',
    column: 'vitc',
    unit: 'mg',
    words: /\bvitamin C\b/,
    need: '40 mg a day',
  },
  {
    id: 'vitamin-k',
    name: 'Vitamin K',
    column: 'vitk',
    unit: 'µg',
    words: /\bvitamin K1?\b/,
    need: 'about 1 µg a day for each kilogram that they weigh',
  },
  { id: 'choline', name: 'Choline', column: 'chol', unit: 'mg', words: /\bcholine\b/i },
  { id: 'leucine', name: 'Leucine', column: 'leu', unit: 'g', words: /\bleucine\b/i },
  { id: 'lysine', name: 'Lysine', column: 'lys', unit: 'g', words: /\blysine\b/i },
] as const satisfies Nutrient[];

export type NutrientId = (typeof nutrients)[number]['id'];

type Mention = { id: NutrientId; text: string };

/** Splits a text at each nutrient that isn't in `seen` yet, and adds the ones it finds. */
export function markNutrients(text: string, seen: Set<string>): (string | Mention)[] {
  const found = nutrients
    .filter(({ id }) => !seen.has(id))
    .flatMap(({ id, words }) => {
      const match = words.exec(text);
      return match ? [{ id, text: match[0], at: match.index }] : [];
    })
    .sort((a, b) => a.at - b.at);
  const parts: (string | Mention)[] = [];
  let done = 0;
  for (const { id, text: words, at } of found) {
    seen.add(id);
    if (at > done) parts.push(text.slice(done, at));
    parts.push({ id, text: words });
    done = at + words.length;
  }
  if (done < text.length) parts.push(text.slice(done));
  return parts;
}

type Texts = Pick<Argument, 'aspects' | 'shortAnswer'> & {
  truePart: Pick<Argument['truePart'], 'text'>;
  rebuttals: Pick<Argument['rebuttals'][number], 'body'>[];
};

/** Topics where a word means something else: fibres in clothes, and calcium from a hen's bones. */
const elsewhere: Record<string, NutrientId> = { clothing: 'fibre', 'eggs-and-honey': 'calcium' };

/** What to leave unmarked from the start of an answer. */
export const seenAtStart = ({ aspects }: Pick<Argument, 'aspects'>) =>
  new Set<string>(aspects.flatMap((aspect) => elsewhere[aspect] ?? []));

/** The nutrients that an answer mentions. */
export function nutrientsIn(argument: Texts): NutrientId[] {
  const seen = seenAtStart(argument);
  const texts = [argument.shortAnswer, argument.truePart.text, ...argument.rebuttals.map(({ body }) => body)];
  const found = new Set(
    texts.flatMap((text) => markNutrients(text, seen)).flatMap((part) => (typeof part === 'string' ? [] : [part.id])),
  );
  return nutrients.flatMap(({ id }) => (found.has(id) ? [id] : []));
}

export const amountOf = (amount: number, unit: string) => `${amount.toFixed(amount < 1 ? 2 : amount < 10 ? 1 : 0)} ${unit}`;
