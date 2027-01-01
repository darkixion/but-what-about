import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { at, pageTypes } from './site.ts';

/** Opens every section, and says how many there were. */
const openAll = (page: Page) =>
  page.evaluate(async () => {
    const all = document.querySelectorAll('details');
    for (const details of all) details.open = true;
    // Check the page as it settles, not halfway through opening.
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(document.getAnimations().map(({ finished }) => finished));
    return all.length;
  });

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });
    for (const path of pageTypes) {
      test(`${path} has no accessibility violations`, async ({ page }) => {
        await page.goto(at(path));
        const check = async () => {
          // Listing everything that passed as well takes much longer on a page with hundreds of links.
          const axe = new AxeBuilder({ page }).options({ resultTypes: ['violations'] });
          return (await axe.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()).violations;
        };
        expect(await check()).toEqual([]);
        // With nothing to open, this would be the same page again.
        if (await openAll(page)) expect(await check()).toEqual([]);
      });
    }
    test('search results have no accessibility violations', async ({ page }) => {
      await page.goto(at('/'));
      await page.getByLabel('But what about').fill('iron');
      await expect(page.getByRole('status')).not.toBeEmpty();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  });
}

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('nothing scrolls sideways at 320 pixels, or with text at 200%', async ({ page }) => {
  for (const path of pageTypes) {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(at(path));
    await openAll(page);
    expect(await sidewaysScroll(page), `${path} at 320 pixels`).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 640, height: 800 });
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    expect(await sidewaysScroll(page), `${path} at 200% text`).toBeLessThanOrEqual(0);
  }
});

test('buttons, summaries and stand-alone links are at least 44 pixels tall', async ({ page }) => {
  for (const path of pageTypes) {
    await page.goto(at(path));
    await openAll(page);
    const small = await page.locator('button:not(.nutrient), summary, input, nav a, [data-tap]').evaluateAll((all) =>
      all
        .filter((element) => element.checkVisibility())
        .map((element) => ({ text: element.textContent?.trim().slice(0, 40), ...element.getBoundingClientRect().toJSON() }))
        .filter(({ width, height }) => height < 44 || width < 44)
        .map(({ text, width, height }) => `${text}: ${Math.round(width)} by ${Math.round(height)}`),
    );
    expect(small, path).toEqual([]);
    // These are words in a sentence, like a link in a paragraph, so the lines around them set the limit.
    const heights = await page.locator('button.nutrient').evaluateAll((all) => all.map((word) => word.getBoundingClientRect().height));
    expect(Math.min(...heights, 44), path).toBeGreaterThanOrEqual(32);
  }
});

test('the main journey works by keyboard alone, with visible focus', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await page.goto(at('/'));
  const focused = page.locator(':focus');
  const expectVisibleFocus = async () => {
    const outline = await focused.evaluate((element) => {
      const { outlineStyle, outlineWidth } = getComputedStyle(element);
      return outlineStyle === 'none' ? 0 : Number.parseFloat(outlineWidth);
    });
    expect(outline).toBeGreaterThanOrEqual(2);
  };
  const tabTo = async (matches: () => Promise<boolean>) => {
    for (let presses = 0; presses < 40; presses++) {
      await page.keyboard.press('Tab');
      if (await matches()) return expectVisibleFocus();
    }
    throw new Error('never reached it with the Tab key');
  };
  const focusedText = async () => (await focused.textContent())?.trim() ?? '';

  await page.keyboard.press('Tab');
  await expect(focused).toHaveText('Skip to the content');
  await expectVisibleFocus();
  await tabTo(async () => (await focused.getAttribute('type')) === 'search');
  await page.keyboard.type('plant iron');
  await expect(page.getByRole('status')).not.toBeEmpty();
  await tabTo(async () => (await focusedText()).includes('Plant iron is barely absorbed'));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(at('/arguments/plant-iron-absorption'));
  // On an answer's own page every section starts open, so the links can be reached straight away.
  await tabTo(async () => /^\d+ sources/.test(await focusedText()));
  await tabTo(async () => (await focused.getAttribute('href'))?.startsWith('http') ?? false);
});

test('closing a section and pressing Tab at once does not lose the focus', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await page.goto(at('/arguments/plant-iron-absorption'));
  const sources = page.getByRole('group').filter({ hasText: /^\d+ sources/ });
  await sources.locator('summary').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(sources).not.toHaveAttribute('open');
  // Wait for the closing animation, which is when the links inside disappear.
  await page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));
  await expect(page.locator(':focus')).toHaveText('Copy answer and sources');
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('nothing animates', async ({ page }) => {
    for (const path of pageTypes) {
      await page.goto(at(path));
      // Count straight after opening, because openAll waits for animations to end.
      const running = await page.evaluate(async () => {
        for (const details of document.querySelectorAll('details')) details.open = true;
        await new Promise(requestAnimationFrame);
        return document.getAnimations().length;
      });
      expect(running, path).toBe(0);
    }
  });
});
