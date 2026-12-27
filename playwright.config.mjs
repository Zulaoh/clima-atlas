import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3111', locale: 'pt-BR', reducedMotion: 'reduce' },
  webServer: { command: 'node server.mjs', env: { PORT: '3111' }, url: 'http://127.0.0.1:3111' },
  projects: ['chromium', 'firefox', 'webkit'].map(browserName => ({ name: browserName, use: { browserName } })),
});
