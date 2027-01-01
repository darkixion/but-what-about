import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { at } from './site.ts';

test.describe('a nutrient in an answer', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(at('/arguments/iron-amount'));
  });

  test('opens a list of foods on the screen, and a tap elsewhere closes it', async ({ page }) => {
    const list = page.getByRole('dialog', { name: 'Iron in plant foods' });
    await expect(list).toBeHidden();
    await page.getByRole('button', { name: 'iron', exact: true }).first().click();
    await expect(list).toBeInViewport({ ratio: 1 });
    await expect(list.getByRole('row')).toHaveCount(9);
    await expect(list.getByRole('row').nth(1)).toContainText('Cannellini beans');
    await page.mouse.click(5, 5);
    await expect(list).toBeHidden();
  });

  test('works by keyboard, and closing it returns to the same place', async ({ page }) => {
    const word = page.getByRole('button', { name: 'iron', exact: true }).first();
    const list = page.getByRole('dialog', { name: 'Iron in plant foods' });
    await word.focus();
    await page.keyboard.press('Enter');
    await expect(list).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(list.getByRole('button', { name: 'Close' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(list).toBeHidden();
    await expect(word).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
    await expect(word).toBeFocused();
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no accessibility violations while open, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.getByRole('button', { name: 'iron', exact: true }).first().click();
      const axe = new AxeBuilder({ page }).options({ resultTypes: ['violations'] });
      expect((await axe.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()).violations).toEqual([]);
    });
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('a nutrient still opens its list', async ({ page }) => {
    await page.goto(at('/iron'));
    await page.locator('button.nutrient').first().click();
    await expect(page.locator('.foods:popover-open')).toHaveCount(1);
  });
});
