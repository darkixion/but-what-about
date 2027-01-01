import { expect, test } from '@playwright/test';
import { at, content } from './site.ts';

const { claim, shortAnswer } = content.arguments['plant-iron-absorption']!;

test.describe('copying an answer', () => {
  test('copies it and says so', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(at('/arguments/plant-iron-absorption'));
    const button = page.getByRole('button', { name: 'Copy answer and sources' });
    await button.click();
    await expect(page.getByRole('status')).toHaveText('Copied');
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain(`“${claim}”\n\n${shortAnswer}\n\nSources:\n`);
    expect(text.endsWith(new URL(at('/arguments/plant-iron-absorption'), page.url()).href)).toBe(true);
    await expect(button).toBeFocused();
  });

  test('when copying is blocked, shows the text ready to copy by hand', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('blocked')) } });
    });
    await page.goto(at('/arguments/plant-iron-absorption'));
    await page.getByRole('button', { name: 'Copy answer and sources' }).click();
    await expect(page.getByRole('status')).toHaveText('Your browser blocked copying. Copy the text from the box below.');
    const box = page.getByRole('textbox', { name: 'Answer and sources' });
    await expect(box).toBeVisible();
    await expect(box).toHaveValue(new RegExp(shortAnswer.slice(0, 40)));
    expect(await box.evaluate((area: HTMLTextAreaElement) => area.selectionEnd - area.selectionStart)).toBeGreaterThan(100);
  });
});

test.describe('without a connection', () => {
  test('one visit is enough to search, open any page and get a helpful not-found page', async ({ page, context }) => {
    await page.goto(at('/'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    // A page newer than the saved copy must still come from the network, so this is a real 404.
    expect((await page.goto(at('/no-such-page')))?.status()).toBe(404);
    // Ready means installed, so every page has been saved by now.
    await context.setOffline(true);
    await page.goto(at('/'));
    await page.getByLabel('But what about').fill('plant iron');
    await expect(page.getByText(shortAnswer)).toBeVisible();
    await page.goto(at('/oxalates'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('But what about oxalates?');
    await page.goto(at('/arguments/oxalates-kidney-stones'));
    await expect(page.locator('.answer')).toBeVisible();
    await page.goto(at('/?q=soya'));
    await expect(page.getByLabel('But what about')).toHaveValue('soya');
    // Links shared on social media arrive with tracking codes on the end.
    await page.goto(at('/iron?fbclid=abc&utm_source=x'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('But what about iron?');
    await page.goto(at('/no-such-page'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("That page isn't here");
  });
});

test('someone who has been before sees the newest page, and the saved one only without a connection', async ({ page, context }) => {
  await page.goto(at('/'));
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    // Stand in for a copy that was saved before the site was last updated.
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      const saved = (await cache.keys()).find(({ url }) => new URL(url).pathname.endsWith('/iron.html'));
      const old = '<!doctype html><title>Old</title><h1>Old copy</h1>';
      if (saved) await cache.put(saved, new Response(old, { headers: { 'content-type': 'text/html' } }));
    }
  });
  await page.goto(at('/iron'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('But what about iron?');
  await context.setOffline(true);
  await page.goto(at('/iron'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Old copy');
});
