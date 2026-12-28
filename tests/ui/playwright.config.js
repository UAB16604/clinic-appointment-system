const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: '.',
  timeout: 20_000,
  workers: 1,
  outputDir: 'results/files',
  reporter: [['list'], ['junit', { outputFile: 'results/junit.xml' }], ['html', { outputFolder: 'results/html', open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:5173',
    channel: process.env.BROWSER_CHANNEL,
    screenshot: 'only-on-failure',
    timezoneId: 'Asia/Karachi',
    viewport: { width: 1200, height: 800 },
  },
});
