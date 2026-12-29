import type { Source } from '../../src/lib/schema.ts';

export interface SourceRecord {
  title: string;
  authors: string;
  year: number;
  publisher: string;
  doi?: string;
  pmid?: string;
  abstract?: string;
  publicationTypes: string[];
  retracted: boolean;
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function plain(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/g, (whole, name: string) => entities[name] ?? whole)
    .replace(/\s+/g, ' ')
    .trim();
}

const first = (xml: string, tag: string) =>
  new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(xml)?.[1];
const every = (xml: string, tag: string) =>
  [...xml.matchAll(new RegExp(`<${tag}(\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map((match) => ({
    attributes: match[1] ?? '',
    inner: match[2] ?? '',
  }));
const cleanTitle = (title: string) => plain(title).replace(/^\[(.*)\]\.?$/, '$1').replace(/\.$/, '');

export function parsePubMed(xml: string): SourceRecord {
  // The reference list holds other studies' IDs, so drop it before looking for this one's.
  const study = first(xml, 'PubmedArticle')?.replace(/<ReferenceList>[\s\S]*<\/ReferenceList>/, '');
  const title = study && first(study, 'ArticleTitle');
  if (!study || !title) throw new Error('No study in the PubMed reply');

  const authors = every(first(study, 'AuthorList') ?? '', 'Author').map(({ inner }) =>
    plain(first(inner, 'CollectiveName') ?? `${first(inner, 'LastName') ?? ''} ${first(inner, 'Initials') ?? ''}`),
  );
  const published = first(study, 'PubDate') ?? '';
  const abstract = every(first(study, 'Abstract') ?? '', 'AbstractText')
    .map(({ attributes, inner }) => {
      const label = /Label="([^"]+)"/.exec(attributes)?.[1];
      return label ? `${label}: ${plain(inner)}` : plain(inner);
    })
    .join('\n');
  const doi = every(study, 'ArticleId').find(({ attributes }) => attributes.includes('"doi"'))?.inner;
  const pmid = first(study, 'PMID');
  const publicationTypes = every(study, 'PublicationType').map(({ inner }) => plain(inner));

  return {
    title: cleanTitle(title),
    authors: authors.join(', '),
    year: Number(/\d{4}/.exec(published)?.[0]),
    publisher: plain(first(study, 'ISOAbbreviation') ?? first(study, 'Title') ?? ''),
    ...(doi && { doi: plain(doi) }),
    ...(pmid && { pmid }),
    ...(abstract && { abstract }),
    publicationTypes,
    retracted: publicationTypes.includes('Retracted Publication'),
  };
}

interface CrossrefWork {
  title?: string[];
  author?: { given?: string; family?: string; name?: string }[];
  'container-title'?: string[];
  publisher?: string;
  issued?: { 'date-parts'?: number[][] };
  DOI?: string;
  abstract?: string;
  type?: string;
  'updated-by'?: { type?: string }[];
}

export function parseCrossref(json: unknown): SourceRecord {
  const work = (json as { message: CrossrefWork }).message;
  const authors = (work.author ?? []).map(({ given, family, name }) => {
    const initials = (given ?? '').split(/[\s.-]+/).map((part) => part.charAt(0)).join('');
    return name ?? `${family ?? ''} ${initials}`.trim();
  });
  const title = work.title?.[0] ?? '';
  return {
    title: cleanTitle(title),
    authors: authors.join(', '),
    year: work.issued?.['date-parts']?.[0]?.[0] ?? Number.NaN,
    publisher: plain(work['container-title']?.[0] ?? work.publisher ?? ''),
    ...(work.DOI && { doi: work.DOI }),
    ...(work.abstract && { abstract: plain(work.abstract) }),
    publicationTypes: work.type ? [work.type] : [],
    retracted:
      /^retracted\b/i.test(title) || (work['updated-by'] ?? []).some(({ type }) => type?.includes('retraction')),
  };
}

/** PubMed does not label cohort studies, so those are set by hand. */
export function sourceType(publicationTypes: string[]): Source['type'] {
  const is = (pattern: RegExp) => publicationTypes.some((type) => pattern.test(type));
  if (is(/meta-analysis|review/i)) return 'review';
  if (is(/trial/i)) return 'trial';
  return 'other-study';
}

export function sourceId({ authors, year }: Pick<SourceRecord, 'authors' | 'year'>): string {
  const surname = (authors.split(',')[0] ?? '')
    .replace(/\s+\p{Lu}+$/u, '')
    .normalize('NFD')
    .replace(/[^\p{L}\d\s-]/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-');
  return `${surname}-${year}`;
}
