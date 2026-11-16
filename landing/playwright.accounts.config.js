import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/accounts',
  outputDir: './account-test-results',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4191', channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
  ],
  webServer: {
    command: 'npx vite --host 127.0.0.1 --port 4191 --strictPort',
    url: 'http://127.0.0.1:4191',
    env: { VITE_SUPABASE_URL: 'http://127.0.0.1:4191', VITE_SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key' },
  },
});
