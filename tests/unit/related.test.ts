import { join } from 'node:path';
import { expect, test } from 'vitest';
import { loadContent } from '../../src/lib/load-content.ts';
import { findRelated } from '../../src/lib/related.ts';

const claim = (text: string, aspects: string[], more: { aka?: string[]; related?: string[] } = {}) => ({
  claim: text,
  aka: more.aka ?? [],
  aspects,
  ...(more.related && { related: more.related }),
});

test('claims that share unusual words come before claims that only share a topic', () => {
  const all = {
    absorbed: claim('Plant iron is barely absorbed', ['iron']),
    haem: claim('You need haem iron from meat', ['iron']),
    tired: claim('Vegans are tired', ['iron']),
    lions: claim('Lions eat meat', ['nature']),
  };
  expect(findRelated(all)['absorbed']).toEqual(['haem', 'tired']);
});

test('claims with nothing in common are left out, even if that leaves none', () => {
  const all = { zoos: claim('Zoos protect animals', ['zoos']), iodine: claim('Iodine is low', ['iodine']) };
  expect(findRelated(all)).toEqual({ zoos: [], iodine: [] });
});

test('a list written by hand is used as it is', () => {
  const all = {
    a: claim('Iron is low', ['iron'], { related: ['c'] }),
    b: claim('Iron is high', ['iron']),
    c: claim('Zoos are good', ['zoos']),
  };
  expect(findRelated(all)['a']).toEqual(['c']);
});

test('in the full catalogue, nearly every claim leads to three others and never to itself', async () => {
  const { content } = await loadContent(join(import.meta.dirname, '../../src/content'));
  const related = findRelated(content.arguments);
  for (const [id, others] of Object.entries(related)) {
    expect(others, id).not.toContain(id);
    expect(new Set(others).size, id).toBe(others.length);
  }
  const full = Object.values(related).filter((others) => others.length === 3).length;
  expect(full).toBeGreaterThan(Object.keys(related).length * 0.95);
  expect(related['plant-iron-absorption']).toContain('need-haem-iron');
});
