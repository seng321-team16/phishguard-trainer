import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { login } from './helpers.js';

const username = process.env.ADMIN_BOOTSTRAP_USERNAME;
const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;

test('an admin creates, edits and deletes a scenario', async ({ page }) => {
  if (!username || !password) {
    throw new Error('Set ADMIN_BOOTSTRAP_USERNAME and ADMIN_BOOTSTRAP_PASSWORD (see .env).');
  }
  const subject = `E2E scenario ${randomUUID().slice(0, 8)}`;
  const renamed = `${subject} edited`;

  await page.goto('/login');
  await login(page, username, password);
  await page.getByRole('link', { name: 'Scenarios', exact: true }).click();

  // Create
  await page.getByRole('link', { name: 'New scenario' }).click();
  await page.locator('#subject').fill(subject);
  await page.locator('#senderName').fill('Payroll Team');
  await page.locator('#senderAddress').fill('payroll@example.com');
  await page.locator('#body').fill('Please confirm your bank details today.');
  await page.locator('#isPhishing-true').check();
  await page.locator('input[name="indicators"]').first().check();
  await page.locator('#explanation').fill('It asks for bank details under time pressure.');
  await page.getByRole('button', { name: 'Save scenario' }).click();

  await page.getByLabel('Search scenarios').fill(subject);
  await expect(page.getByRole('button', { name: `Delete: ${subject}` })).toBeVisible();

  // Edit
  await page.getByRole('link', { name: `Edit: ${subject}` }).click();
  await expect(page.locator('#subject')).toHaveValue(subject);
  await page.locator('#subject').fill(renamed);
  await page.getByRole('button', { name: 'Save scenario' }).click();

  await page.getByLabel('Search scenarios').fill(subject);
  await expect(page.getByRole('button', { name: `Delete: ${renamed}` })).toBeVisible();

  // Delete, only after the confirmation
  await page.getByRole('button', { name: `Delete: ${renamed}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete scenario' }).click();

  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByText('No scenario matches your search')).toBeVisible();
});

test('an admin sees the statistics', async ({ page }) => {
  if (!username || !password) {
    throw new Error('Set ADMIN_BOOTSTRAP_USERNAME and ADMIN_BOOTSTRAP_PASSWORD (see .env).');
  }

  await page.goto('/login');
  await login(page, username, password);
  await page.getByRole('link', { name: 'Statistics', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Statistics' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Users' })).toContainText(/[1-9]\d*/);
  await expect(page.getByRole('region', { name: 'Completed sessions' })).toContainText(/\d+/);
  await expect(page.getByRole('region', { name: 'Average score' })).toContainText(/\d+\.\d/);
});
