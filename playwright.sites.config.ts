import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e-sites',
  workers: 1,
  retries: 0,
  use: {
    baseURL: 'https://lexi-formosa.test/',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
