import { test, expect } from '@playwright/test';
import { loginToWorkspace } from './helpers/auth.js';

test.describe('AI Productivity Assistant Flow', () => {
  test('Loads AI status badge and generates a structured task preview from natural language', async ({
    page,
  }) => {
    await loginToWorkspace(page);
    await page.goto('/ai-assistant', { waitUntil: 'domcontentloaded' });

    await expect(
      page.getByRole('heading', { name: /AI Productivity Assistant/i })
    ).toBeVisible();

    // Verify AI status badge renders (configured model or integration-ready badge)
    const statusBadge = page
      .locator('.tasks-header .kbd-badge')
      .filter({ hasText: /gemini|openai|Integration-Ready/i })
      .first();
    await expect(statusBadge).toBeVisible({ timeout: 30000 });

    const promptInput = page.locator('textarea.form-control').first();
    await promptInput.fill(
      'Prepare Q3 API security audit and Postman regression suite by next Friday, high priority, 4 hours'
    );

    const generateBtn = page.getByRole('button', {
      name: /Generate Task Preview/i,
    });
    await expect(generateBtn).toBeEnabled({ timeout: 15000 });
    await generateBtn.click();

    // Assert structured preview renders cleanly without error
    const previewBox = page.locator('.ai-preview-box');
    await expect(previewBox).toBeVisible({ timeout: 45000 });
    await expect(
      previewBox.getByRole('button', { name: /1-Click Create Task/i })
    ).toBeVisible();
    await expect(page.locator('.alert-error')).toHaveCount(0);
  });
});
