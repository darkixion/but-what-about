/**
 * Usage: node scripts/look-up-source.ts [--save] <PMID | PMCID | DOI | "search words">...
 * Add a type to override the guess: 11010941=trial
 * --save writes src/content/sources/<author-year>.yaml and keeps the abstract in .transcripts/abstracts/.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { stringify } from 'yaml';
import type { Source } from '../src/lib/schema.ts';
import { parseCrossref, parsePubMed, sourceId, sourceType, type SourceRecord } from './lib/records.ts';

const root = join(import.meta.dirname, '..');
const eutils = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';

async function get(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    await wait(400); // PubMed allows three requests a second.
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (response.ok) return response;
    if (attempt === 3 || response.status === 404) throw new Error(`${new URL(url).host} answered ${response.status}`);
    await wait(2000 * attempt);
  }
}

async function searchPubMed(term: string, limit = 5): Promise<string[]> {
  const query = new URLSearchParams({ db: 'pubmed', retmode: 'json', retmax: String(limit), sort: 'relevance', term });
  const reply = (await (await get(`${eutils}/esearch.fcgi?${query}`)).json()) as {
    esearchresult: { idlist?: string[] };
  };
  return reply.esearchresult.idlist ?? [];
}

const fromPubMed = async (pmid: string) =>
  parsePubMed(await (await get(`${eutils}/efetch.fcgi?db=pubmed&retmode=xml&id=${pmid}`)).text());

async function lookUp(query: string): Promise<SourceRecord[]> {
  if (/^\d{4,}$/.test(query)) return [await fromPubMed(query)];
  if (/^PMC\d+$/i.test(query)) {
    const [pmid] = await searchPubMed(`${query}[pmcid]`, 1);
    if (!pmid) throw new Error('not in PubMed');
    return [await fromPubMed(pmid)];
  }
  if (query.startsWith('10.')) {
    const [pmid] = await searchPubMed(`"${query}"[doi]`, 1);
    if (pmid) {
      const record = await fromPubMed(pmid);
      if (record.doi?.toLowerCase() === query.toLowerCase()) return [record];
    }
    return [parseCrossref(await (await get(`https://api.crossref.org/works/${encodeURIComponent(query)}`)).json())];
  }
  const records: SourceRecord[] = [];
  for (const pmid of await searchPubMed(query)) records.push(await fromPubMed(pmid));
  // An exact title is a match, however many near misses PubMed adds.
  const wanted = query.replace(/\[ti\]$/, '').toLowerCase();
  const exact = records.find(({ title }) => title.toLowerCase().includes(wanted));
  return exact ? [exact] : records;
}

async function save(record: SourceRecord, type: Source['type']): Promise<string> {
  const folder = join(root, 'src/content/sources');
  const base = sourceId(record);
  let id = base;
  const { title, authors, year, publisher, doi, pmid, retracted } = record;
  const names = authors.split(', ');
  const url = pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : `https://doi.org/${doi}`;
  const source: Source = {
    title,
    authors: names.length > 6 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} others` : authors,
    year,
    publisher,
    type,
    ...(doi && { doi }),
    ...(pmid && { pmid }),
    url,
    retracted,
  };
  const contents = stringify(source, { lineWidth: 0 });
  // Two studies can share an author and year. The same study saved again keeps its file.
  for (const letter of ['', 'b', 'c', 'd', 'e']) {
    id = `${base}${letter}`;
    const path = join(folder, `${id}.yaml`);
    const taken = await readFile(path, 'utf8').catch(() => undefined);
    if (taken === undefined || taken.includes(`url: ${url}\n`)) break;
  }
  await writeFile(join(folder, `${id}.yaml`), contents);
  const abstracts = join(root, '.transcripts/abstracts');
  await mkdir(abstracts, { recursive: true });
  await writeFile(join(abstracts, `${id}.txt`), `${title}\n${authors} (${year})\n${url}\n\n${record.abstract ?? 'No abstract.'}\n`);
  return id;
}

function findings(abstract: string): string {
  const results = abstract.search(/^(RESULTS|FINDINGS|MAIN RESULTS)\b/im);
  return results >= 0 ? abstract.slice(results) : abstract.slice(-1400);
}

const saving = process.argv.includes('--save');
for (const argument of process.argv.slice(2).filter((value) => value !== '--save')) {
  const [, query = argument, type] = /^(.*?)(?:=([a-z-]+))?$/.exec(argument) ?? [];
  try {
    const records = await lookUp(query);
    if (records.length === 0) throw new Error('nothing found');
    for (const record of records) {
      const kind = (type as Source['type'] | undefined) ?? sourceType(record.publicationTypes);
      const id = saving && records.length === 1 ? await save(record, kind) : sourceId(record);
      const { title, authors, year, publisher, pmid, doi, abstract, retracted } = record;
      console.log(`## ${id} [${kind}]${retracted ? ' RETRACTED' : ''} PMID ${pmid ?? '-'} DOI ${doi ?? '-'}`);
      console.log(`${title}. ${authors.split(', ').slice(0, 3).join(', ')} (${year}) ${publisher}`);
      // A search lists titles only. One study prints its findings, and --save keeps the whole abstract.
      if (records.length === 1) console.log(abstract ? findings(abstract) : 'No abstract.');
    }
  } catch (error) {
    console.error(`## ${query}: FAILED, ${error instanceof Error ? error.message : error}\n`);
    process.exitCode = 1;
  }
}
