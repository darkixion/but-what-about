import MiniSearch from 'minisearch';
import type { Content } from './check-content.ts';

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

function tokenise(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/\bb[\s-]+(?=\d)/g, 'b')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

const processTerm = (term: string) => (ignored.has(term) ? null : term);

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

export function createSearch(docs: SearchDoc[]): (query: string) => SearchDoc[] {
  const byId = new Map(docs.map((doc) => [doc.id, doc]));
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
      // Short words are too easy to confuse with each other to forgive a typo in them.
      fuzzy: (term) => (term.length > 4 ? 0.2 : false),
      prefix: (term) => term.length > 2,
      // Someone who types one word usually wants the whole topic.
      boostDocument: (id) => (byId.get(String(id))?.kind === 'aspect' ? 2.5 : 1),
    },
  });
  index.addAll(docs);

  return (query) => {
    const results = index.search(query);
    const best = results[0]?.score ?? 0;
    // Any one shared word counts as a match, so drop the ones that barely fit.
    return results.filter(({ score }) => score >= best * 0.15).flatMap(({ id }) => byId.get(String(id)) ?? []);
  };
}
