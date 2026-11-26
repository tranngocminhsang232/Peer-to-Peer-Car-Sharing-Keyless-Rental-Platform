import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';

const localChrome =
  'C:\\Users\\ADMIN\\AppData\\Local\\ms-playwright\\chromium-1248\\chrome-win64\\chrome.exe';
const localHeadlessShell =
  'C:\\Users\\ADMIN\\AppData\\Local\\ms-playwright\\chromium_headless_shell-1248\\chrome-headless-shell-win64\\chrome-headless-shell.exe';

const executablePath = fs.existsSync(localHeadlessShell)
  ? localHeadlessShell
  : fs.existsSync(localChrome)
    ? localChrome
    : undefined;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command:
      "node -e \"const cp=require('child_process');function s(){const p=cp.spawn('cmd.exe',['/c','pnpm dev'],{stdio:'inherit'});p.on('exit',c=>{if(c!==0)s();});}s();\"",
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 60000,
  },
});
