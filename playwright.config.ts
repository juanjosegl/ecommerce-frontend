import { defineConfig, devices } from "@playwright/test";

const CI = !!process.env.CI;
const API_URL = process.env.E2E_API_URL ?? "http://localhost:3000";

/**
 * End-to-end suite for the AM Shop storefront. It drives a production build of this app
 * against a real backend (see docs/qa/README.md for the local setup).
 */
export default defineConfig({
  testDir: "./e2e/specs",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  workers: CI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
    ["junit", { outputFile: "test-results/junit.xml" }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3001",
    locale: "es-CO",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // CI builds in its own step; locally this builds once and reuses a running server.
        command: CI ? "pnpm start -p 3001" : "pnpm build && pnpm start -p 3001",
        url: "http://localhost:3001/es",
        reuseExistingServer: !CI,
        timeout: 240_000,
        env: { NEXT_PUBLIC_API_URL: API_URL },
      },
});
