import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { styleProblems } from '../../src/lib/house-style.ts';
import { allPages, aspectPages, at, content, pageTypes } from './site.ts';

const search = 'But what about';

test.describe('search', () => {
  test.beforeEach(({ page }) => page.goto(at('/')));

  test('shows an answer while typing, without a tap, and announces the count', async ({ page }) => {
    await page.getByLabel(search).fill('plant iron');
    await expect(page.getByText(content.arguments['plant-iron-absorption']!.shortAnswer)).toBeInViewport();
    await expect(page.getByRole('status')).toHaveText(/\d+ answers?/);
    await expect(page.getByRole('heading', { name: 'Nutrition' })).toBeHidden();
  });

  test('clearing it brings the topics back', async ({ page }) => {
    await page.getByLabel(search).fill('iron');
    await page.getByLabel(search).fill('');
    await expect(page.getByRole('heading', { name: 'Nutrition' })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('');
  });

  test('finding nothing says so and offers the topics', async ({ page }) => {
    await page.getByLabel(search).fill('zzzz');
    await expect(page.getByRole('status')).toHaveText('Nothing found for “zzzz”. Try another word, or pick a topic.');
    await expect(page.getByRole('heading', { name: 'Nutrition' })).toBeVisible();
  });

  test('going back from an answer keeps the results', async ({ page }) => {
    await page.getByLabel(search).fill('plant iron');
    await page.getByRole('link', { name: 'Plant iron is barely absorbed' }).click();
    await expect(page).toHaveURL(at('/arguments/plant-iron-absorption'));
    await page.goBack();
    await expect(page.getByLabel(search)).toHaveValue('plant iron');
    await expect(page.getByRole('link', { name: 'Plant iron is barely absorbed' })).toBeVisible();
  });
});

test('the home page says what veganism is and that the diet is healthy, and steps aside for results', async ({ page }) => {
  await page.goto(at('/'));
  const intro = page.getByText('Veganism means avoiding using or harming animals, as far as is practical.');
  await expect(intro).toBeVisible();
  await expect(page.getByText('a well-planned vegan diet is a healthy choice for adults')).toBeVisible();
  await expect(page.getByRole('link', { name: 'What veganism means' })).toHaveAttribute('href', at('/how-this-works#veganism'));
  await expect(page.getByRole('link', { name: 'see the evidence on health' })).toHaveAttribute('href', at('/arguments/vegan-diet-unhealthy'));
  await page.getByLabel(search).fill('protein');
  await expect(page.getByText(content.arguments['not-enough-protein']!.shortAnswer)).toBeVisible();
  await expect(intro).toBeHidden();
});

test.describe('topic page', () => {
  test('shows each argument with its answer and true part while closed', async ({ page }) => {
    await page.goto(at('/iron'));
    const { claim, shortAnswer, truePart, rebuttals } = content.arguments['plant-iron-absorption']!;
    const card = page.getByRole('article').filter({ hasText: claim });
    await expect(card.getByText(shortAnswer)).toBeVisible();
    await expect(card.getByText(truePart.text)).toBeVisible();
    await expect(card.getByText(rebuttals[0]!.body)).toBeHidden();
    await card.getByText(`${rebuttals.length} rebuttals`).click();
    await expect(card.getByText(rebuttals[0]!.body)).toBeVisible();
  });

  test('Open all opens everything and Close all closes it', async ({ page }) => {
    await page.goto(at('/iron'));
    const closed = page.locator('main details:not([open])');
    const total = await closed.count();
    expect(total).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Open all' }).click();
    await expect(closed).toHaveCount(0);
    await page.getByRole('button', { name: 'Close all' }).click();
    await expect(closed).toHaveCount(total);
  });

  test('text does not spill over what follows while a section is opening', async ({ page, context }) => {
    await page.goto(at('/iron'));
    const devtools = await context.newCDPSession(page);
    await devtools.send('Animation.enable');
    await devtools.send('Animation.setPlaybackRate', { playbackRate: 0.02 });
    const spills = await page.evaluate(async () => {
      const [opening, next] = document.querySelectorAll('main details');
      opening!.setAttribute('open', '');
      for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
      next!.scrollIntoView({ block: 'center', behavior: 'instant' });
      const { left, top, width } = next!.getBoundingClientRect();
      const found = new Set<string>();
      for (let x = left + 4; x < left + width; x += 12) {
        for (let y = top + 14; y < top + 200; y += 6) {
          const hit = document.elementFromPoint(x, y);
          if (hit && opening!.contains(hit)) found.add(hit.tagName);
        }
      }
      return [...found];
    });
    expect(spills).toEqual([]);
  });

  test('every citation shows its check result in words', async ({ page }) => {
    await page.goto(at('/arguments/plant-iron-absorption'));
    const argument = content.arguments['plant-iron-absorption']!;
    const cited = argument.rebuttals.flatMap(({ citations }) => citations);
    const rebuttals = page.getByRole('group').filter({ hasText: /^\d+ rebuttals/ });
    await expect(rebuttals.getByText('Confirmed', { exact: true })).toHaveCount(
      cited.filter(({ result }) => result === 'confirmed').length,
    );
    await expect(rebuttals.getByText('Added by us, not cited in the video')).toHaveCount(
      cited.filter(({ citedBy }) => citedBy === 'added').length,
    );
  });

  test('video links go to the right moment, with the ID intact', async ({ page }) => {
    await page.goto(at('/arguments/plant-iron-absorption'));
    await expect(page.locator('a[href="https://www.youtube.com/watch?v=5Q8PtgBa9k8&t=91s"]')).toBeVisible();
  });
});

/** Four tabs share the work, so the time doesn't grow as fast as the catalogue. */
const visitAll = async (context: BrowserContext, paths: readonly string[], look: (page: Page, path: string) => Promise<void>) => {
  const waiting = [...paths];
  let visited = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      const page = await context.newPage();
      for (let path = waiting.shift(); path !== undefined; path = waiting.shift()) {
        await page.goto(at(path));
        await look(page, path);
        visited++;
      }
    }),
  );
  expect(visited).toBe(paths.length);
};

test('on a phone, the first answer of every topic is on the first screen', async ({ context, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await visitAll(context, aspectPages, async (page, path) => {
    const box = await page.locator('.answer').first().boundingBox();
    expect(box && box.y + box.height, path).toBeLessThanOrEqual(812);
  });
});

test('the sources page lists every source with each use', async ({ page }) => {
  await page.goto(at('/sources'));
  const main = page.getByRole('main');
  await expect(main.locator('[data-source]')).toHaveCount(Object.keys(content.sources).length);
  const entry = main.locator('[data-source="hurrell-2010"]');
  await expect(entry.getByText('Confirmed', { exact: true }).first()).toBeVisible();
  // Beside the claim itself, "Confirmed" would read as if the study confirmed the argument.
  await expect(entry).toContainText(content.arguments['plant-iron-absorption']!.truePart.citations[0]!.for);
  await expect(entry).toContainText('Used in “Plant iron is barely absorbed”', { useInnerText: true });
  await expect(main).not.toContainText(/Confirmed\s+for/, { useInnerText: true });
  await expect(entry.getByRole('link', { name: 'Plant iron is barely absorbed' })).toHaveAttribute(
    'href',
    at('/arguments/plant-iron-absorption'),
  );
});

test('the method page is open about its limits', async ({ page }) => {
  await page.goto(at('/how-this-works'));
  const main = page.getByRole('main');
  await expect(main).toContainText('Claude');
  await expect(main).toContainText('it worked from abstracts');
  await expect(main).toContainText('mainly from vegan creators');
  await expect(main).toContainText('This site makes the case for veganism');
  await expect(main.getByRole('heading', { name: 'What veganism means' })).toHaveAttribute('id', 'veganism');
  await expect(main).toContainText('The environment is a separate question');
  await expect(main).toContainText('not medical advice');
});

test('every internal link works, and every page has one h1 and its own title', async ({ context, request, isMobile }) => {
  test.skip(isMobile, 'the same pages on both');
  const links = new Set<string>();
  const titles = new Map<string, string>();
  await visitAll(context, allPages, async (page, path) => {
    await expect(page.locator('h1'), path).toHaveCount(1);
    const title = await page.title();
    expect(titles.get(title), `${path} shares its title`).toBeUndefined();
    titles.set(title, path);
    const found = await page.locator('a[href]').evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href));
    for (const link of found) if (new URL(link).origin === new URL(page.url()).origin) links.add(link.split('#')[0]!);
  });
  expect(titles.size).toBe(allPages.length);
  await Promise.all([...links].map(async (link) => expect((await request.get(link)).status(), link).toBe(200)));
});

test('a page gives the same address that its links use', async ({ page }) => {
  await page.goto(at('/iron'));
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', new URL(at('/iron'), page.url()).href);
  await page.goto(at('/'));
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', new URL(at('/'), page.url()).href);
});

test('the wording follows the house style', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the same words on both');
  for (const path of pageTypes) {
    await page.goto(at(path));
    // Study titles are quoted as published, and search words include US spellings.
    const text = await page.evaluate(() => {
      for (const skipped of document.querySelectorAll('cite, script')) skipped.remove();
      return `${document.title}\n${document.body.textContent}`;
    });
    expect(styleProblems(text), path).toEqual([]);
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('topics can still be browsed and opened', async ({ page }) => {
    await page.goto(at('/'));
    await expect(page.getByLabel(search)).toBeHidden();
    await page.getByRole('main').getByRole('link', { name: 'Iron', exact: true }).click();
    const card = page.getByRole('article').first();
    await card.locator('summary').first().click();
    await expect(card.locator('details[open]')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Open all' })).toBeHidden();
  });
});
