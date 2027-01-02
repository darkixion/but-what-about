import { expect, test } from '@playwright/test';
import { argumentPages, aspectPages, at, content } from './site.ts';

test('a long topic page lists its claims, and each one leads to its answer', async ({ page }) => {
  await page.goto(at('/overall-health'));
  const count = Object.values(content.arguments).filter(({ aspects }) => aspects.includes('overall-health')).length;
  const list = page.getByRole('navigation', { name: 'Claims on this page' });
  await expect(list.getByRole('link')).toHaveCount(0);
  await list.getByText(`Jump to one of ${count} claims`).click();
  await expect(list.getByRole('link')).toHaveCount(count);
  await list.getByRole('link', { name: 'Vegans age faster' }).click();
  await expect(page).toHaveURL(/#vegans-age-faster$/);
  await expect(page.locator('#vegans-age-faster .answer')).toBeInViewport();
});

test('a short topic page has no list', async ({ page }) => {
  await page.goto(at('/selenium'));
  await expect(page.getByRole('navigation', { name: 'Claims on this page' })).toHaveCount(0);
});

test('an answer suggests what to read next, and how to report a mistake', async ({ page }) => {
  await page.goto(at('/arguments/iron-amount'));
  const next = page.getByRole('navigation', { name: 'Related claims' });
  await expect(next.getByRole('link')).toHaveText(
    content.arguments['iron-amount']!.related!.map((id) => `“${content.arguments[id]!.claim}”`),
  );
  const report = await page.getByRole('main').getByRole('link', { name: 'Report a mistake on GitHub' }).getAttribute('href');
  expect(new URL(report!).searchParams.get('title')).toBe(`Problem with: ${content.arguments['iron-amount']!.claim}`);
});

test('the sitemap lists every page once, at the address the page gives for itself', async ({ request, baseURL }) => {
  const xml = await (await request.get(at('/sitemap.xml'))).text();
  const listed = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address);
  const pages = ['/', '/sources', '/how-this-works', ...aspectPages, ...argumentPages];
  expect(listed.toSorted()).toEqual(pages.map((path) => `${baseURL}${at(path)}`).toSorted());
});

test('a shared link has its own picture', async ({ page }) => {
  await page.goto(at('/arguments/iron-amount'));
  const meta = (name: string) => page.locator(`meta[property="og:image${name}"]`).getAttribute('content');
  expect(await meta('')).toBe(new URL(at('/pictures/iron-amount.jpg'), page.url()).href);
  expect(await meta(':alt')).toContain(content.arguments['iron-amount']!.claim);
  await page.goto(at('/iron'));
  expect(await meta('')).toBe(new URL(at('/pictures/site.jpg'), page.url()).href);
});
