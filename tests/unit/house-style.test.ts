import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { styleProblems } from '../../src/lib/house-style.ts';

const root = join(import.meta.dirname, '../..');

test.each([
  ['Fibre and haemoglobin rose, and the size of the prize grew.', []],
  ['Iron matters \u2014 a lot.', ['has an em dash']],
  ['Maize was oversized', []],
  ['The World Health Organization is an organization', ['US spelling: organization']],
  ['High in fiber', ['US spelling: fiber']],
  ['Oestrogen, phytoestrogens and anaemia', []],
  ['Estrogen and anemia', ['US spelling: Estrogen', 'US spelling: anemia']],
  ['Low hemoglobin and Behavior', ['US spelling: hemoglobin', 'US spelling: Behavior']],
  ['They analyzed and optimized it', ['US spelling: analyzed', 'US spelling: optimized']],
  ['A crucial and robust result', ['overused word: crucial', 'overused word: robust']],
])('%s', (text, expected) => {
  expect(styleProblems(text)).toEqual(expected);
});

test('no file we wrote has an em dash', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root })
    .toString()
    .split('\n')
    // Study and video titles are quoted exactly as published.
    .filter((file) => /\.(ts|astro|css|md|yaml|yml)$/.test(file) && !/content\/(sources|videos)\//.test(file));
  expect(files.filter((file) => readFileSync(join(root, file), 'utf8').includes('\u2014'))).toEqual([]);
});
