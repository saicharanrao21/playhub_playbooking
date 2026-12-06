import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

function resolveLocalChromiumExecutable(): string | undefined {
  if (process.env.CI) return undefined;
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [
    path.join(
      localAppData,
      'ms-playwright',
      'chromium_headless_shell-1234',
      'chrome-headless-shell-win64',
      'chrome-headless-shell.exe',
    ),
    path.join(localAppData, 'ms-playwright', 'chromium-1234', 'chrome-win64', 'chrome.exe'),
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((p) => p && fs.existsSync(p));
}

const executablePath = resolveLocalChromiumExecutable();

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  use: {
    baseURL: 'http://localhost:5173',
    headless: true,
    viewport: { width: 1280, height: 800 },
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: {
    command: 'npm run preview -- --port 5173',
    port: 5173,
    reuseExistingServer: true,
    timeout: 60000,
  },
});
