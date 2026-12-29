/** Requests every outside link in the catalogue. Usage: node scripts/check-links.ts */
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { loadContent } from '../src/lib/load-content.ts';

const { content } = await loadContent(join(import.meta.dirname, '../src/content'));
const links = [
  ...Object.entries(content.sources).map(([id, { url }]) => ({ id: `sources/${id}`, url, request: url })),
  ...Object.keys(content.videos).map((id) => {
    const url = `https://www.youtube.com/watch?v=${id}`;
    // A removed video still answers 200 on its own page, but not here.
    return { id: `videos/${id}`, url, request: `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}` };
  }),
];
const byHost = Map.groupBy(links, ({ request }) => new URL(request).host);

/** One request at a time to each site, and different sites side by side. */
const results = await Promise.all(
  [...byHost.values()].map(async (group) => {
    const failures: string[] = [];
    for (const { id, url, request } of group) {
      const status = await fetch(request, { signal: AbortSignal.timeout(20_000) }).then(
        async (response) => {
          await response.body?.cancel();
          // PubMed answers scripts with 203, which still counts as found.
          return response.ok ? 'ok' : response.status;
        },
        (error: unknown) => String(error),
      );
      if (status !== 'ok') failures.push(`${id}: ${status} ${url}`);
      await wait(350);
    }
    return failures;
  }),
);
const failures = results.flat();
for (const failure of failures) console.error(failure);
console.log(`${links.length} links, ${failures.length} to look at by hand`);
process.exitCode = failures.length > 0 ? 1 : 0;
