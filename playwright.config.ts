import { defineConfig } from '@playwright/test';

const url = 'http://127.0.0.1:4192';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  workers: 1,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    baseURL: url,
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    viewport: { width: 1280, height: 900 },
    launchOptions: {
      executablePath,
      args: ['--enable-unsafe-swiftshader'],
    },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4192 --strictPort --bypass-lock',
    url,
    timeout: 120_000,
    reuseExistingServer: false,
    stdout: 'pipe',
  },
});
