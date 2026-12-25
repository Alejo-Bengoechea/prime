import { defineConfig, devices } from '@playwright/test';

// Puerto propio: las pruebas nunca tocan los datos de la app en 4173.
const PORT = 4174;
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

/** Flujos críticos sobre la compilación de producción. */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    actionTimeout: 5_000,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'phone-chromium', use: { ...devices['Desktop Chrome'], ...phone } },
    // Lo más parecido a Safari de iPhone que se puede automatizar en Windows.
    { name: 'phone-webkit', use: { ...devices['iPhone 14'], viewport: phone.viewport } },
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, testMatch: /layout\.spec/ },
  ],
  webServer: {
    // Modo y carpeta propios, para poder probar con la app abierta en 4173.
    command: `npx vite build --mode e2e --outDir dist-e2e --emptyOutDir && npx vite preview --mode e2e --outDir dist-e2e --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
