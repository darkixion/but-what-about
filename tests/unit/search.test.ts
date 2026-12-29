import { join } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';
import type { Content } from '../../src/lib/check-content.ts';
import { loadContent } from '../../src/lib/load-content.ts';
import { buildDocs, createSearch, type SearchDoc } from '../../src/lib/search.ts';

let search: (query: string) => SearchDoc[];

const b12: SearchDoc = {
  id: 'aspects/test-b12',
  kind: 'aspect',
  title: 'Vitamin B12',
  aka: ['cobalamin'],
  aspectNames: [],
  path: '/test-b12',
};

beforeAll(async () => {
  const { content } = await loadContent(join(import.meta.dirname, '../../src/content'));
  // Keep this suite steady as the catalogue grows.
  const keep = ['iron', 'oxalates'];
  const some: Pick<Content, 'aspects' | 'arguments'> = {
    aspects: Object.fromEntries(Object.entries(content.aspects).filter(([id]) => keep.includes(id))),
    arguments: Object.fromEntries(
      Object.entries(content.arguments).filter(([, { aspects }]) => aspects.some((id) => keep.includes(id))),
    ),
  };
  search = createSearch([...buildDocs(some), b12]);
});

const titles = (query: string) => search(query).map(({ title }) => title);

describe('building the list', () => {
  test('an argument carries its answer, its address and its aspect names', () => {
    const found = search('oxalates in spinach stop you absorbing iron')[0];
    expect(found).toMatchObject({
      kind: 'argument',
      path: '/arguments/oxalates-block-iron',
      aspectNames: ['Oxalates', 'Iron'],
    });
    expect(found?.shortAnswer).toMatch(/^That has been tested/);
  });
  test('an aspect links to its page', () => {
    expect(search('iron').find(({ kind }) => kind === 'aspect')).toMatchObject({ title: 'Iron', path: '/iron' });
  });
});

describe('finding things', () => {
  test('a short phrase shows an answer near the top', () => {
    const top = search('plant iron').slice(0, 3);
    expect(top.some(({ kind, shortAnswer }) => kind === 'argument' && shortAnswer)).toBe(true);
  });
  test('a full spoken sentence finds the right argument first', () => {
    const [first] = search("you can't absorb iron from plants").filter(({ kind }) => kind === 'argument');
    expect(first?.title).toBe('Plant iron is barely absorbed');
  });
  test.each(['But what about oxalates?', 'oxolates', 'OXALATE', 'what about oxalate'])('%s finds Oxalates', (query) => {
    expect(titles(query)[0]).toBe('Oxalates');
  });
  test.each(['anemia', 'anaemia', 'ferritin', 'heme', 'haem iron', 'iro'])('%s finds Iron', (query) => {
    expect(titles(query)).toContain('Iron');
  });
  test.each(['b12', 'b 12', 'B-12', 'vitamin b 12'])('%s finds B12', (query) => {
    expect(titles(query)[0]).toBe('Vitamin B12');
  });
});

describe('nothing to find', () => {
  test.each(['', '   ', '???', 'but what about', 'zzzz'])('%j gives no results', (query) => {
    expect(search(query)).toEqual([]);
  });
});

test('300 entries are searched well within 50 ms', () => {
  const words = 'iron zinc protein calcium water land cost taste nature farm soy fish bone brain heart'.split(' ');
  const pick = (seed: number) => words[seed % words.length]!;
  const docs = Array.from({ length: 300 }, (_, i): SearchDoc => {
    const title = `${pick(i)} ${pick(i * 7 + 3)} ${pick(i * 3 + 1)} claim ${i}`;
    return { id: `a/${i}`, kind: 'argument', title, aka: [pick(i + 5)], aspectNames: [pick(i + 2)], path: `/a/${i}` };
  });
  const find = createSearch(docs);
  const times = Array.from({ length: 100 }, (_, i) => {
    const start = performance.now();
    find(`${pick(i)} ${pick(i + 4)} ${pick(i + 9).slice(0, 3)}`);
    return performance.now() - start;
  });
  expect(Math.max(...times)).toBeLessThan(50);
});

test.each([
  ['plant iron', ['Iron']],
  ['lions eat meat', ['Nature and evolution']],
  ['vegan kids', ['Children and pregnancy']],
  ['meat', ['Meat alternatives']],
])('on the full catalogue, "%s" suggests only topics that fit', async (query, expected) => {
  const { content } = await loadContent(join(import.meta.dirname, '../../src/content'));
  const topics = createSearch(buildDocs(content))(query).filter(({ kind }) => kind === 'aspect');
  expect(topics.map(({ title }) => title)).toEqual(expected);
});

test.each([
  ['protien', 'Protein'],
  ['protine', 'Protein'],
  ['zink', 'Zinc'],
  ['calcuim', 'Calcium and bones'],
  ['soybean', 'Soya'],
  ['colesterol', 'Cholesterol and heart disease'],
  ['omega 3', 'Omega-3'],
  ['oxolates', 'Oxalates'],
  ['iodene', 'Iodine'],
])('on the full catalogue, "%s" finds %s', async (query, expected) => {
  const { content } = await loadContent(join(import.meta.dirname, '../../src/content'));
  expect(createSearch(buildDocs(content))(query).find(({ kind }) => kind === 'aspect')?.title).toBe(expected);
});
