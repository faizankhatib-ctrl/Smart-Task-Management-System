import { test, expect } from '@playwright/test';
import { loginToWorkspace } from './helpers/auth.js';

async function assertNoHorizontalOverflow(page) {
  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.innerWidth);
}

test.describe('Mobile Responsive Layout (390x844)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('Landing and Login pages have zero horizontal overflow on mobile', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', { name: /Organize Smarter/i })
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.auth-card')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test('Dashboard has zero horizontal overflow and mobile sidebar drawer toggles cleanly', async ({
    page,
  }) => {
    await loginToWorkspace(page);
    await assertNoHorizontalOverflow(page);

    const menuBtn = page.locator('button[aria-label="Open navigation menu"]');
    await expect(menuBtn).toBeVisible();
    await menuBtn.click();

    const sidebar = page.locator('aside.sidebar');
    await expect(sidebar).toHaveClass(/open/);

    await sidebar.getByRole('link', { name: /My Tasks/i }).click();
    await expect(page).toHaveURL(/\/tasks$/);
    await expect(sidebar).not.toHaveClass(/open/);
    await assertNoHorizontalOverflow(page);
  });
});
