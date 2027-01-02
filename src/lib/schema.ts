import { z } from 'astro/zod';

const text = z.string().trim().min(1);
/** Astro's YAML reader turns an unquoted date into a Date. Keep it as text either way. */
const isoDate = z.preprocess(
  (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value),
  z.iso.date(),
);

export const groups = ['nutrition', 'health', 'environment', 'ethics', 'practical'] as const;

export const aspectSchema = z.strictObject({
  name: text,
  group: z.enum(groups),
  /** Other words people search for. */
  aka: z.array(text),
  summary: text,
  /** Arguments to show at the top of the page, in this order. */
  first: z.array(text).optional(),
});

/** The check result belongs here, not on the source: one study can support one claim and not another. */
export const citationSchema = z.strictObject({
  source: text,
  /** The exact point this source is cited for. */
  for: text,
  /** `added` means the video named no study and this one was found afterwards. */
  citedBy: z.enum(['video', 'added']),
  result: z.enum(['confirmed', 'partly', 'not-confirmed']),
  read: z.enum(['abstract', 'full-text', 'page', 'none']),
  note: text.optional(),
  checkedOn: isoDate,
});

export const truePartSchema = z.strictObject({
  /** `nothing` means the claim was checked and no part of it held up. */
  kind: z.enum(['evidence', 'reasoning', 'nothing']),
  text,
  citations: z.array(citationSchema).default([]),
});

export const rebuttalSchema = z.strictObject({
  headline: text,
  body: text,
  kind: z.enum(['evidence', 'reasoning']),
  /** Where in each video the point is made, in seconds from the start. */
  videos: z.array(z.strictObject({ id: text, start: z.int().nonnegative() })),
  citations: z.array(citationSchema).default([]),
});

export const argumentSchema = z.strictObject({
  /** The claim the way people say it. */
  claim: text,
  aka: z.array(text),
  aspects: z.array(text).min(1),
  /** The case in a sentence or two. */
  shortAnswer: text,
  truePart: truePartSchema,
  rebuttals: z.array(rebuttalSchema),
  /** Claims to suggest next. Only needed when the ones picked automatically don't fit. */
  related: z.array(text).optional(),
});

export const sourceSchema = z.strictObject({
  title: text,
  /** Authors, or the organisation behind a report. */
  authors: text,
  year: z.int().min(1800).max(2100),
  publisher: text,
  type: z.enum(['trial', 'cohort', 'review', 'other-study', 'report', 'dataset', 'book']),
  doi: text.optional(),
  pmid: text.optional(),
  url: z.url({ protocol: /^https?$/ }),
  retracted: z.boolean(),
});

export const videoSchema = z.strictObject({
  title: text,
  channel: text,
  published: isoDate,
  /** Whose claim the video answers, when it says so. */
  answers: text.optional(),
});

export type Aspect = z.output<typeof aspectSchema>;
export type Citation = z.output<typeof citationSchema>;
export type TruePart = z.output<typeof truePartSchema>;
export type Rebuttal = z.output<typeof rebuttalSchema>;
export type Argument = z.output<typeof argumentSchema>;
export type Source = z.output<typeof sourceSchema>;
export type Video = z.output<typeof videoSchema>;
