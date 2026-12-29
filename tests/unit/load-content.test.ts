import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { loadContent } from '../../src/lib/load-content.ts';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'content-'));
  for (const folder of ['aspects', 'arguments', 'sources', 'videos']) await mkdir(join(dir, folder));
});
afterEach(() => rm(dir, { recursive: true }));

test('keeps the capitals in a video ID', async () => {
  await writeFile(
    join(dir, 'videos/wLrW7KbmHUs.yaml'),
    'title: A title\nchannel: A channel\npublished: "2024-03-01"\n',
  );
  const { content, problems } = await loadContent(dir);
  expect(problems).toEqual([]);
  expect(Object.keys(content.videos)).toEqual(['wLrW7KbmHUs']);
});

test('reports a misspelled field and leaves the file out', async () => {
  await writeFile(join(dir, 'aspects/iron.yaml'), 'name: Iron\ngroup: nutrition\naka: []\nsumary: Typo\n');
  const { content, problems } = await loadContent(dir);
  expect(content.aspects).toEqual({});
  expect(problems.map((problem) => problem.file)).toEqual(['aspects/iron.yaml', 'aspects/iron.yaml']);
  expect(problems.map((problem) => problem.message).join('\n')).toMatch(/summary[\s\S]*sumary/);
});

test('reports a file that is not valid YAML', async () => {
  await writeFile(join(dir, 'aspects/iron.yaml'), 'name: "Iron\n');
  const { problems } = await loadContent(dir);
  expect(problems).toHaveLength(1);
  expect(problems[0]?.file).toBe('aspects/iron.yaml');
});
