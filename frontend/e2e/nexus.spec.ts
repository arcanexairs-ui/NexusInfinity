import { expect, test } from '@playwright/test';

test('loads the command dashboard and reports a live API connection', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Command Nexus' })).toBeVisible();
  await expect(page.getByText('API ONLINE')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Infrastructure Universe')).toBeVisible();
  await expect(page.getByRole('button', { name: /Run simulation/i })).toBeEnabled();
});

test('navigates between domain workspaces without losing the application shell', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('API ONLINE')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Energy Grid' }).click();
  await expect(page.getByRole('heading', { name: 'Energy Grid' })).toBeVisible();
  await page.getByRole('button', { name: 'System Observatory' }).click();
  await expect(page.getByRole('heading', { name: 'System Observatory' })).toBeVisible();
  await page.getByRole('button', { name: 'Command Nexus' }).click();
  await expect(page.getByRole('heading', { name: 'Command Nexus' })).toBeVisible();
});

test('simulation controls update the backend-backed dashboard state', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('API ONLINE')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Run simulation/i }).click();
  await expect(page.getByRole('button', { name: /Pause simulation/i })).toBeVisible({ timeout: 10_000 });
});
