import { join } from 'node:path';
import { checkContent } from '../src/lib/check-content.ts';
import { loadContent } from '../src/lib/load-content.ts';

const { content, problems } = await loadContent(join(import.meta.dirname, '../src/content'));
problems.push(...checkContent(content, { allowUnused: process.argv.includes('--allow-unused') }));

for (const { file, message } of problems) console.error(`${file}: ${message}`);

const count = (entries: object) => Object.keys(entries).length;
console.log(
  `${count(content.aspects)} aspects, ${count(content.arguments)} arguments, ` +
    `${count(content.sources)} sources, ${count(content.videos)} videos, ${problems.length} problems`,
);
process.exitCode = problems.length > 0 ? 1 : 0;
