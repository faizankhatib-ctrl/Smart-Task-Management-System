import { expect } from '@playwright/test';

/**
 * Logs into TaskFlow using E2E credentials if configured,
 * otherwise launches the Instant Demo Workspace.
 */
export async function loginToWorkspace(page) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });

  const email = process.env.E2E_TEST_EMAIL;
  const password = process.env.E2E_TEST_PASSWORD;

  if (email && password) {
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.getByRole('button', { name: /^Sign In$/i }).click();
  } else {
    const demoBtn = page.getByRole('button', {
      name: /Instant Demo Workspace/i,
    });
    await expect(demoBtn).toBeVisible();
    await demoBtn.click();
  }

  await page.waitForURL('**/dashboard', { timeout: 45000 });
  await expect(page.locator('.kpi-grid')).toBeVisible({ timeout: 25000 });
}

/**
 * Registers a fresh timestamped test user via /register and waits for Dashboard.
 */
export async function registerUniqueUser(page) {
  const uniqueEmail = `e2e_${Date.now()}_${Math.floor(Math.random() * 10000)}@taskflow.test`;

  await page.goto('/register', { waitUntil: 'domcontentloaded' });
  await page.locator('input[name="name"]').fill('Playwright QA');
  await page.locator('input[name="email"]').fill(uniqueEmail);
  await page.locator('input[name="password"]').fill('TaskFlow123!');
  await page.locator('input[name="confirmPassword"]').fill('TaskFlow123!');

  await page.getByRole('button', { name: /Create Account/i }).click();
  await page.waitForURL('**/dashboard', { timeout: 45000 });

  return uniqueEmail;
}
