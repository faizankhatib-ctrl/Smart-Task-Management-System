import { test, expect } from '@playwright/test';
import { loginToWorkspace } from './helpers/auth.js';

test.describe('Core Workspace E2E Flow', () => {
  test('Creates a Project & linked Task, verifies Dashboard/My Tasks/Calendar/Timesheets/Analytics, toggles theme, and cleans up', async ({
    page,
  }) => {
    await loginToWorkspace(page);

    const stamp = Date.now();
    const projectName = `E2E Project ${stamp}`;
    const taskTitle = `E2E Linked Task ${stamp}`;

    // 1. Create a Project on /projects
    await page.goto('/projects', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /New Project/i }).click();
    const projectModal = page.locator('.modal-panel');
    await expect(projectModal).toBeVisible();
    await projectModal.locator('input[name="name"]').fill(projectName);
    await projectModal
      .locator('textarea[name="description"]')
      .fill('Automated Playwright E2E test project');
    await projectModal
      .getByRole('button', { name: /Create Project/i })
      .click();

    await expect(
      page.locator('.project-card').filter({ hasText: projectName }).first()
    ).toBeVisible({ timeout: 25000 });

    // 2. Create a Task linked to that Project via /add-task
    await page.goto('/add-task', { waitUntil: 'domcontentloaded' });
    await page.locator('input[name="title"]').fill(taskTitle);
    await page
      .locator('textarea[name="description"]')
      .fill('Task linked to automated E2E project');

    const projectSelect = page.locator('#task-project-select');
    await expect(
      projectSelect.locator('option', { hasText: projectName })
    ).toBeAttached({ timeout: 20000 });
    await projectSelect.selectOption({ label: projectName });

    await page.getByRole('button', { name: /High/i }).click();
    await page.getByRole('button', { name: /Create Task/i }).click();
    await page.waitForURL('**/tasks', { timeout: 30000 });

    // 3. Verify Task appears in My Tasks
    const taskCard = page
      .locator('.task-card')
      .filter({ hasText: taskTitle })
      .first();
    await expect(taskCard).toBeVisible({ timeout: 20000 });

    // 4. Verify Task appears on Dashboard
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(taskTitle).first()).toBeVisible({
      timeout: 20000,
    });

    // 5. Update Task status on My Tasks
    await page.goto('/tasks', { waitUntil: 'domcontentloaded' });
    const statusSelect = page.locator(
      `select[aria-label="Change status for ${taskTitle}"]`
    );
    await expect(statusSelect).toBeVisible({ timeout: 20000 });
    await statusSelect.selectOption('In Progress');
    await expect(statusSelect).toHaveValue('In Progress');

    // 6. Check Calendar page
    await page.goto('/calendar', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', { name: /Calendar & Timeline/i, level: 2 })
    ).toBeVisible({ timeout: 20000 });
    await expect(page.locator('.calendar-grid')).toBeVisible({ timeout: 20000 });

    // 7. Check Timesheets page
    await page.goto('/timesheets', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', {
        name: /Time Tracking & Timesheets/i,
        level: 2,
      })
    ).toBeVisible({ timeout: 20000 });
    await expect(
      page.getByRole('button', { name: /Log Manual Time/i })
    ).toBeVisible();

    // 8. Check Analytics page
    await page.goto('/analytics', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', { name: /Analytics & Reports/i, level: 2 })
    ).toBeVisible({ timeout: 20000 });
    await expect(page.locator('.kpi-grid')).toBeVisible({ timeout: 20000 });

    // 9. Toggle Dark / Light theme via Topbar
    const htmlRoot = page.locator('html');
    const initialTheme = (await htmlRoot.getAttribute('data-theme')) || 'dark';
    const expectedNextTheme = initialTheme === 'dark' ? 'light' : 'dark';

    const themeBtn = page.locator('.topbar button[aria-label*="Switch to "]');
    await themeBtn.click();
    await expect(htmlRoot).toHaveAttribute('data-theme', expectedNextTheme);

    // Toggle back to restore initial theme
    await themeBtn.click();
    await expect(htmlRoot).toHaveAttribute('data-theme', initialTheme);

    // 10. Clean up: Delete the Task and then the Project
    await page.goto('/tasks', { waitUntil: 'domcontentloaded' });
    await page.locator(`button[aria-label="Delete ${taskTitle}"]`).click();
    const deleteTaskModal = page.locator('.modal-panel');
    await expect(deleteTaskModal).toBeVisible();
    await deleteTaskModal
      .getByRole('button', { name: /^Delete Task$/i })
      .click();
    await expect(
      page.locator('.task-card').filter({ hasText: taskTitle })
    ).toHaveCount(0, { timeout: 20000 });

    await page.goto('/projects', { waitUntil: 'domcontentloaded' });
    await page.locator(`button[aria-label="Delete ${projectName}"]`).click();
    const deleteProjectModal = page.locator('.modal-panel');
    await expect(deleteProjectModal).toBeVisible();
    await deleteProjectModal
      .getByRole('button', { name: /^Delete Project$/i })
      .click();
    await expect(
      page.locator('.project-card').filter({ hasText: projectName })
    ).toHaveCount(0, { timeout: 20000 });
  });
});
