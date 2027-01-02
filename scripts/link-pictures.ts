// Draws the picture that goes with each shared link, and saves them in dist/pictures. Run it after the build:
//   node scripts/link-pictures.ts
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { loadContent } from '../src/lib/load-content.ts';

const root = join(import.meta.dirname, '..');
const { content } = await loadContent(join(root, 'src/content'));
const font = readFileSync(join(root, 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2')).toString('base64');
const out = join(root, 'dist/pictures');
mkdirSync(out, { recursive: true });

const cards = [
  { name: 'site', claim: 'But what about…?', answer: 'Answers to arguments against veganism, with the sources checked.' },
  ...Object.entries(content.arguments).map(([name, { claim, shortAnswer }]) => ({
    name,
    claim: `“${claim}”`,
    answer: shortAnswer,
  })),
];

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Archivo; src: url(data:font/woff2;base64,${font}); font-weight: 100 900; font-stretch: 62% 125%; }
* { box-sizing: border-box; margin: 0; }
body { background: #3a174d; color: #fff; display: flex; flex-direction: column; font-family: Archivo; gap: 32px; height: 630px; padding: 52px 60px; width: 1200px; }
h1 { font-stretch: 78%; font-weight: 780; letter-spacing: -0.015em; line-height: 1.04; text-wrap: balance; }
#answer { background: #ffc93c; border-radius: 16px; color: #2a1238; font-weight: 500; line-height: 1.3; margin-block: auto; padding: 28px 34px; }
footer { font-size: 30px; font-weight: 600; }
</style><h1></h1><p id="answer"></p><footer>But What About</footer>`;

const browser = await chromium.launch();
const waiting = [...cards];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.load('780 40px Archivo'));
    for (let card = waiting.shift(); card; card = waiting.shift()) {
      const fits = await page.evaluate(({ claim, answer }) => {
        const title = document.querySelector('h1')!;
        const text = document.querySelector<HTMLElement>('#answer')!;
        title.textContent = claim;
        text.textContent = answer;
        // The largest size at which everything still fits.
        for (let size = 92; size >= 44; size -= 4) {
          title.style.fontSize = `${size}px`;
          text.style.fontSize = `${Math.max(32, size * 0.44)}px`;
          if (document.body.scrollHeight <= 630 && title.scrollWidth <= title.clientWidth) return true;
        }
        return false;
      }, card);
      if (!fits) throw new Error(`${card.name}: the words don't fit on the picture`);
      await page.screenshot({ path: join(out, `${card.name}.jpg`), type: 'jpeg', quality: 65 });
    }
  }),
);
await browser.close();
console.log(`${cards.length} pictures`);
