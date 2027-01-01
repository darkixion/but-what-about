import { expect, test } from 'vitest';
import saved from '../../src/data/nutrient-foods.json' with { type: 'json' };
import { amountOf, markNutrients, nutrients, nutrientsIn } from '../../src/lib/nutrients.ts';

const marked = (text: string, seen = new Set<string>()) =>
  markNutrients(text, seen).flatMap((part) => (typeof part === 'string' ? [] : [`${part.id}:${part.text}`]));

test('marks a nutrient where it is first mentioned and keeps every word', () => {
  const text = 'Iron helps. Plants have iron, zinc and vitamin C.';
  expect(marked(text)).toEqual(['iron:Iron', 'zinc:zinc', 'vitamin-c:vitamin C']);
  const parts = markNutrients(text, new Set());
  expect(parts.map((part) => (typeof part === 'string' ? part : part.text)).join('')).toBe(text);
});

test('does not mark the same nutrient twice across the texts of one answer', () => {
  const seen = new Set<string>();
  expect(marked('Iron is in lentils.', seen)).toEqual(['iron:Iron']);
  expect(marked('More iron, and some calcium.', seen)).toEqual(['calcium:calcium']);
});

test.each([
  ['haem iron is absorbed better', []],
  ['non-haem iron', []],
  ['the heme iron', []],
  ['animal protein', []],
  ['whey protein', []],
  ['a protein powder', []],
  ['plant protein', ['protein:protein']],
  ['vitamin K2', []],
  ['vitamin K', ['vitamin-k:vitamin K']],
  ['beta-carotene', ['vitamin-a:beta-carotene']],
  ['omega-3 fats', ['omega-3:omega-3']],
  ['microfibres', []],
  ['environment', []],
  ['proteins', []],
  ['calcium oxalate stones', []],
  ['the protein that holds on to it', []],
  ['iodine, B2 and B12', ['riboflavin:B2']],
  ['vitamin B2', ['riboflavin:vitamin B2']],
])('"%s" marks %j', (text, expected) => {
  expect(marked(text)).toEqual(expected);
});

const argument = (aspects: string[], shortAnswer: string) => ({
  aspects,
  shortAnswer,
  truePart: { text: 'Zinc too.' },
  rebuttals: [{ body: 'And calcium.' }],
});

test('lists what an answer mentions, in the order that the lists are shown', () => {
  expect(nutrientsIn(argument(['iron'], 'Iron matters.'))).toEqual(['iron', 'calcium', 'zinc']);
});

test('fibre in an answer about clothes is not the kind that you eat', () => {
  expect(nutrientsIn(argument(['clothing'], 'Every fibre sheds.'))).not.toContain('fibre');
});

test('calcium in an answer about hens is in their bones, not in food', () => {
  expect(nutrientsIn(argument(['eggs-and-honey'], 'Calcium goes into shells.'))).not.toContain('calcium');
});

test('every nutrient has eight foods, from the most to the least', () => {
  expect(Object.keys(saved.foods)).toEqual(nutrients.map(({ id }) => id));
  for (const { id } of nutrients) {
    const amounts = saved.foods[id].map(({ amount }) => amount);
    expect(amounts, id).toHaveLength(8);
    expect(amounts, id).toEqual(amounts.toSorted((a, b) => b - a));
    expect(amounts.at(-1), id).toBeGreaterThan(0);
  }
});

test.each([
  [3.996, 'mg', '4.0 mg'],
  [0.348, 'g', '0.35 g'],
  [683, 'mg', '683 mg'],
  [12.34, 'g', '12 g'],
])('shows %d %s as %s', (amount, unit, expected) => {
  expect(amountOf(amount, unit)).toBe(expected);
});
