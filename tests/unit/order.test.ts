import { expect, test } from 'vitest';
import { inOrder } from '../../src/lib/order.ts';

const entry = (id: string, ...aspects: string[]) => ({ id, data: { aspects } });
const ids = (first: string[] | undefined, entries: ReturnType<typeof entry>[]) =>
  inOrder({ id: 'protein', first }, entries).map(({ id }) => id);

test('arguments named first lead, in the order given', () => {
  const entries = [entry('a', 'protein'), entry('b', 'protein'), entry('c', 'protein')];
  expect(ids(['c', 'b'], entries)).toEqual(['c', 'b', 'a']);
});

test('then arguments that belong here most, and the rest keep their order', () => {
  const entries = [entry('a', 'sport', 'protein'), entry('b', 'protein'), entry('c', 'protein', 'sport')];
  expect(ids(undefined, entries)).toEqual(['b', 'c', 'a']);
  expect(ids(['a'], entries)).toEqual(['a', 'b', 'c']);
});
