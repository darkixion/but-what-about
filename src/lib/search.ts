import MiniSearch from 'minisearch';
import type { Content } from './check-content.ts';
import { sameSpelling } from './spelling.ts';

export interface SearchDoc {
  id: string;
  kind: 'aspect' | 'argument';
  title: string;
  /** Other wordings people type. Never shown. */
  aka: string[];
  /** For an argument, the aspects it appears under. */
  aspectNames: string[];
  shortAnswer?: string;
  /** Address inside the site, before the base path is added. */
  path: string;
}

/** Words that carry no meaning here, including the "but what about" prompt itself. */
const ignored = new Set(
  `a about all am an and any are as at be because been but by can cant cannot could did do does doesnt dont for from
  get gets give gives had has have how i if in into is isnt it its just me more my need no not of on or our really so
  some than that thats the their them then there they this to too us vegan vegans veganism was we what whats when
  which who why will with would you your youre`.split(/\s+/),
);

/** Words found all over the catalogue. They count, but far less than the words around them. */
const common = new Set(['animal', 'animals', 'diet', 'eat', 'eating', 'food', 'meat', 'milk', 'plant', 'plants']);

/** Words that are right as they stand, but look like misspellings of others here. "Goat" isn't "gout". */
const notTypos = new Set(
  'agave ants ban bans bill carbon care cars cramps cream crickets dating facing flight flights france goat goats hemp home pale plane planes planet pugs racism racist skinny spiders theme'.split(' '),
);

function tokenise(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/\bb[\s-]+(?=\d)/g, 'b')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Runs on the catalogue and on what people type, so both end up in the same form. */
const processTerm = (term: string) => (ignored.has(term) ? null : sameSpelling(term));

export function buildDocs(content: Pick<Content, 'aspects' | 'arguments'>): SearchDoc[] {
  const aspects = Object.entries(content.aspects).map(
    ([id, { name, aka }]): SearchDoc => ({
      id: `aspects/${id}`,
      kind: 'aspect',
      title: name,
      aka,
      aspectNames: [],
      path: `/${id}`,
    }),
  );
  const claims = Object.entries(content.arguments).map(
    ([id, { claim, aka, aspects: ids, shortAnswer }]): SearchDoc => ({
      id: `arguments/${id}`,
      kind: 'argument',
      title: claim,
      aka,
      aspectNames: ids.map((aspect) => content.aspects[aspect]?.name ?? aspect),
      shortAnswer,
      path: `/arguments/${id}`,
    }),
  );
  return [...aspects, ...claims];
}

/** The whole text in one form, ignored words included, so "just eat meat" differs from "eat meat". */
const phrase = (text: string) => tokenise(text).map(sameSpelling).join(' ');

export function createSearch(docs: SearchDoc[]): (query: string) => SearchDoc[] {
  const byId = new Map(docs.map((doc) => [doc.id, doc]));
  const phrases = new Map(docs.map(({ id, title, aka }) => [id, new Set([title, ...aka].map(phrase))]));
  const index = new MiniSearch<SearchDoc>({
    fields: ['title', 'aka', 'aspectNames'],
    extractField: (doc, field) => {
      const value = doc[field as keyof SearchDoc];
      return Array.isArray(value) ? value.join(' ') : (value ?? '');
    },
    tokenize: tokenise,
    processTerm,
    searchOptions: {
      boost: { title: 3, aka: 2 },
      boostTerm: (term) => (common.has(term) ? 0.3 : 1),
      // Two edits covers swapped letters, as in "protien". Short words are too easy to confuse with each other.
      fuzzy: (term) => (notTypos.has(term) ? false : term.length > 5 ? 2 : term.length > 3 ? 1 : false),
      prefix: (term) => term.length > 2,
      // Someone who types one word usually wants the whole topic.
      boostDocument: (id) => (byId.get(String(id))?.kind === 'aspect' ? 2.5 : 1),
    },
  });
  index.addAll(docs);

  return (query) => {
    const typed = phrase(query);
    // One word usually means the whole topic, so it takes a longer wording to put a single answer first.
    const canBeExact = (doc: SearchDoc) => doc.kind === 'aspect' || typed.includes(' ');
    const results = index.search(query).flatMap(({ id, score }) => {
      const doc = byId.get(String(id));
      return doc ? [{ doc, score, exact: canBeExact(doc) && phrases.get(doc.id)!.has(typed) }] : [];
    });
    const best = (kind: SearchDoc['kind']) => results.find(({ doc }) => doc.kind === kind)?.score ?? 0;
    // Any one shared word counts as a match, so drop what barely fits. Topics are held to a higher bar,
    // because an unrelated one looks like a mistake.
    const lowest = { aspect: best('aspect') * 0.7, argument: best('argument') * 0.15 };
    const fits = results.filter(({ doc, score }) => score >= lowest[doc.kind]);
    // Someone who types a title or one of its other wordings exactly wants that one first.
    return [...fits.filter(({ exact }) => exact), ...fits.filter(({ exact }) => !exact)].map(({ doc }) => doc);
  };
}
