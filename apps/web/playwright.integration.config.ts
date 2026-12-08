import { defineConfig, devices } from '@playwright/test';

// These tests modify data. Require an explicitly selected local test database.
const database = new URL(process.env.DATABASE_URL || 'postgresql://invalid/invalid');
if (
  !['localhost', '127.0.0.1'].includes(database.hostname) ||
  !/(test|e2e)/i.test(database.pathname)
) {
  throw new Error('Browser integration requires an explicit local test/e2e DATABASE_URL.');
}

export default defineConfig({
  testDir: './test',
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: {
    baseURL: process.env.UI_BASE_URL || 'http://localhost:3100',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
