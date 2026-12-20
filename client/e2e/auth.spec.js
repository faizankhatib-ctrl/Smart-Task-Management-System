import { test, expect } from '@playwright/test';
import { registerUniqueUser } from './helpers/auth.js';

test.describe('Authentication & Navigation Flows', () => {
  test('Landing page loads and navigates to Login and Register', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', { name: /Organize Smarter/i })
    ).toBeVisible();

    await page
      .locator('.landing-nav-actions')
      .getByRole('link', { name: /Sign In/i })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: /Sign in/i })).toBeVisible();

    await page.getByRole('link', { name: /Create one free/i }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(
      page.getByRole('heading', { name: /Create your account/i })
    ).toBeVisible();
  });

  test('Back to Home button works on both Login and Register pages', async ({
    page,
  }) => {
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    const loginBackBtn = page.locator('.auth-back-link');
    await expect(loginBackBtn).toBeVisible();
    await loginBackBtn.click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/register', { waitUntil: 'domcontentloaded' });
    const registerBackBtn = page.locator('.auth-back-link');
    await expect(registerBackBtn).toBeVisible();
    await registerBackBtn.click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('Registers a unique timestamped user and redirects to Dashboard', async ({
    page,
  }) => {
    await registerUniqueUser(page);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('.kpi-grid')).toBeVisible({ timeout: 25000 });
  });
});
