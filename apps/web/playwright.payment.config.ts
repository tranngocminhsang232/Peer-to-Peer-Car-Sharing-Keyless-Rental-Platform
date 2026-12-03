import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const envPath = resolve(__dirname, '../../.env');
if (existsSync(envPath)) process.loadEnvFile(envPath);

// Run against a development web server and an API built from the current source.
export default defineConfig({
  testDir: './test',
  testMatch: 'payment-checkout-regression.spec.ts',
  workers: 1,
  timeout: 60000,
  use: { baseURL: process.env.UI_BASE_URL || 'http://localhost:3000', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
