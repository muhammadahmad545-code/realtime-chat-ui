import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests against the real API with an empty in-memory database.
 * The API is expected next to this folder; set API_DIR if it is somewhere else.
 */
const API_PORT = 3210;
const WEB_PORT = 3311;
const ci = !!process.env.CI;

export default defineConfig({
  testDir: './e2e',
  // Every test makes its own people and room, so they can run side by side.
  fullyParallel: true,
  workers: ci ? 2 : 3,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  timeout: 40_000,
  expect: { timeout: 8_000 },
  reporter: ci ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    actionTimeout: 8_000,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /phone/,
    },
    { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: /phone/ },
  ],
  webServer: [
    {
      command: 'npm run dev:memory',
      cwd: process.env.API_DIR ?? '../realtime-chat-api',
      url: `http://localhost:${API_PORT}/health`,
      env: {
        PORT: String(API_PORT),
        CLIENT_URL: `http://localhost:${WEB_PORT}`,
        // All the tests come from one address.
        AUTH_ATTEMPTS: '1000',
        REQUESTS_PER_MINUTE: '10000',
        SITE_OWNER: 'site-owner',
      },
      timeout: 120_000,
    },
    {
      command: `npx vite build --outDir dist-e2e --logLevel warn && npx vite preview --outDir dist-e2e --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      // Not "localhost": Socket.IO ignores a lost connection there, and a test needs it.
      env: { VITE_API_URL: `http://127.0.0.1:${API_PORT}` },
      timeout: 120_000,
    },
  ],
});
