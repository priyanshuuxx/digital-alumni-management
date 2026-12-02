import { defineConfig, devices } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const database = process.env.BROWSER_TEST_DB || `alumni_browser_${randomUUID().replaceAll('-', '')}`;
process.env.BROWSER_TEST_DB = database;
const apiPort = 5151;
const clientPort = 5274;
const baseURL = `http://localhost:${clientPort}`;
const mongoBase = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017';
const mongoURL = new URL(mongoBase);
mongoURL.pathname = `/${database}`;
process.env.BROWSER_TEST_MONGO = mongoURL.href;

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHROME === '1' ? 'chrome' : undefined },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 960 } } },
    { name: 'laptop', use: {viewport:{width:1024,height:800}} },
    { name: 'large-mobile', use: {viewport:{width:430,height:920}} },
    { name: 'tablet', use: { viewport: { width: 768, height: 1180 } } },
    { name: 'mobile', use: { viewport: { width: 375, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: 'npm run build -- --outDir node_modules/.browser-build && npm exec concurrently -- --kill-others "npm run start" "npm exec vite -- preview --host localhost --outDir node_modules/.browser-build"',
    url: `${baseURL}/api/v1/health`,
    timeout: 25000,
    env: { MONGODB_URI: mongoURL.href, CLIENT_PORT: String(clientPort), PORT: String(apiPort), CLIENT_ORIGIN: baseURL, SMTP_HOST: '', MAIL_FROM: '' },
  },
  globalTeardown: './tests/browser/cleanup.js',
});
