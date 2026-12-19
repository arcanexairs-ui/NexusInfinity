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


test('registers a traffic sensor through the shared device registry', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('API ONLINE')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Device Registry' }).click();
  await page.getByLabel('DEVICE NAME').fill('E2E traffic counter');
  await page.getByLabel('DEVICE CLASS').selectOption('traffic_sensor');
  await page.getByLabel('LOCATION / SITE').fill('CITY-E2E');
  await page.getByRole('button', { name: 'Register device' }).click();
  await expect(page.getByText('E2E traffic counter')).toBeVisible({ timeout: 10_000 });
});
