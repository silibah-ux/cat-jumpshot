import { defineConfig, devices } from '@playwright/test';

// TARGET=single runs the same tests against the bundled dist/cat-jumpshot.html.
const page = process.env.TARGET === 'single' ? '/dist/preview.html' : '/index.html';

export default defineConfig({
  testDir: 'tests',
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // CHROMIUM_PATH lets a machine reuse an existing Chromium instead of `npx playwright install chromium`.
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'], executablePath: process.env.CHROMIUM_PATH || undefined }
  },
  metadata: { page },
  projects: [
    { name: 'phone', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 860 } } }
  ],
  webServer: {
    command: 'node tools/serve.mjs',
    url: 'http://localhost:5173/index.html',
    reuseExistingServer: true,
    timeout: 20_000
  }
});
