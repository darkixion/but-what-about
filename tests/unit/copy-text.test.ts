import { expect, test } from 'vitest';
import { copyText } from '../../src/lib/copy-text.ts';
import type { Argument, Citation, Source } from '../../src/lib/schema.ts';

const source = (title: string, year: number, url: string): Source => ({
  title,
  authors: 'Someone A',
  year,
  publisher: 'J',
  type: 'trial',
  url,
  retracted: false,
});
const sources = {
  one: source('First study', 2001, 'https://example.org/1'),
  two: source('Second study', 2002, 'https://example.org/2'),
  three: source('Third study', 2003, 'https://example.org/3'),
};
const cite = (id: string, over: Partial<Citation> = {}): Citation => ({
  source: id,
  for: 'A point.',
  citedBy: 'video',
  result: 'confirmed',
  read: 'abstract',
  checkedOn: '2026-12-29',
  ...over,
});
const argument = (trueCitations: Citation[], citations: Citation[]): Argument => ({
  claim: 'Plant iron is barely absorbed',
  aka: [],
  aspects: ['iron'],
  shortAnswer: 'It still counts.',
  truePart: { kind: 'evidence', text: 'Less is absorbed.', citations: trueCitations },
  rebuttals: [{ headline: 'H', body: 'B', kind: 'evidence', videos: [{ id: 'v', start: 0 }], citations }],
});
const page = 'https://example.org/arguments/plant-iron';

test('gives the claim, the answer, the sources and the address as plain text', () => {
  expect(copyText(argument([], [cite('one'), cite('two')]), sources, page)).toBe(
    `“Plant iron is barely absorbed”

It still counts.

Sources:
First study (2001) https://example.org/1
Second study (2002) https://example.org/2

${page}`,
  );
});

test('a source that only partly supports the point carries its note', () => {
  expect(copyText(argument([], [cite('one', { result: 'partly', note: 'Sheep only.' })]), sources, page)).toContain(
    'First study (2001) https://example.org/1 (Partly supports: Sheep only.)\n',
  );
});

test('a note on a confirmed source travels with it', () => {
  const text = copyText(argument([], [cite('one', { note: 'This study points the other way.' })]), sources, page);
  expect(text).toContain('First study (2001) https://example.org/1 (This study points the other way.)\n');
});

test('an unconfirmed source is left out', () => {
  const text = copyText(
    argument([], [cite('one'), cite('two', { result: 'not-confirmed', read: 'none', note: 'Not found.' })]),
    sources,
    page,
  );
  expect(text).not.toContain('Second study');
});

test('each source appears once, rebuttals first, then the true part', () => {
  const text = copyText(argument([cite('three'), cite('one')], [cite('one'), cite('one')]), sources, page);
  expect(text.match(/study \(/g)).toHaveLength(2);
  expect(text.indexOf('First study')).toBeLessThan(text.indexOf('Third study'));
});

test('with no sources there is no Sources heading', () => {
  expect(copyText(argument([], []), sources, page)).toBe(
    `“Plant iron is barely absorbed”\n\nIt still counts.\n\n${page}`,
  );
});
