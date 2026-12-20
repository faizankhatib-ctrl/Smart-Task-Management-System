import { test, expect } from '@playwright/test';
import { loginToWorkspace } from './helpers/auth.js';

test.describe('Task CRUD End-to-End Flow', () => {
  test('Creates a task, verifies it in My Tasks & Dashboard, updates status, and deletes it', async ({
    page,
  }) => {
    await loginToWorkspace(page);

    const uniqueTitle = `E2E Automated Task ${Date.now()}`;

    // 1. Create Task via /add-task
    await page.goto('/add-task', { waitUntil: 'domcontentloaded' });
    await page.locator('input[name="title"]').fill(uniqueTitle);
    await page
      .locator('textarea[name="description"]')
      .fill('Created and verified by Playwright E2E automation.');
    await page.getByRole('button', { name: /High/i }).click();

    await page.getByRole('button', { name: /Create Task/i }).click();
    await page.waitForURL('**/tasks', { timeout: 30000 });

    // 2. Verify it appears in My Tasks
    const taskCard = page
      .locator('.task-card')
      .filter({ hasText: uniqueTitle })
      .first();
    await expect(taskCard).toBeVisible({ timeout: 20000 });

    // 3. Verify it also appears on Dashboard Recent Activity
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(uniqueTitle).first()).toBeVisible({
      timeout: 20000,
    });

    // 4. Return to My Tasks and update status to In Progress
    await page.goto('/tasks', { waitUntil: 'domcontentloaded' });
    const statusSelect = page.locator(
      `select[aria-label="Change status for ${uniqueTitle}"]`
    );
    await expect(statusSelect).toBeVisible({ timeout: 20000 });
    await statusSelect.selectOption('In Progress');
    await expect(statusSelect).toHaveValue('In Progress');

    // 5. Delete the task to keep workspace clean
    await page
      .locator(`button[aria-label="Delete ${uniqueTitle}"]`)
      .click();
    const deleteModal = page.locator('.modal-panel');
    await expect(deleteModal).toBeVisible();
    await deleteModal.getByRole('button', { name: /^Delete Task$/i }).click();

    await expect(
      page.locator('.task-card').filter({ hasText: uniqueTitle })
    ).toHaveCount(0, { timeout: 20000 });
  });
});
