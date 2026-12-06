import { defineConfig, devices } from "@playwright/test";

const repairPort = process.env.NBL_PLAYWRIGHT_REPAIR_PORT === "4174" ? 4174 : 4173;
const localURL = `http://127.0.0.1:${repairPort}`;
const baseURL = process.env.NBL_BASE_URL || localURL;
// Opt in to additional browsers only for targeted compatibility work.
// Install the corresponding binaries before running this matrix.
const extended = process.env.NBL_BROWSER_MATRIX === "extended";

export default defineConfig({
  testDir: "./tests/browser",
  timeout: 30_000,
  expect: { timeout: 7_500 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["line"], ["html", { outputFolder: "playwright-report", open: "never" }]]
    : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "off"
  },
  webServer: process.env.NBL_BASE_URL
    ? undefined
    : {
        command: `python3 -m http.server ${repairPort} --bind 127.0.0.1`,
        url: localURL,
        reuseExistingServer: !process.env.CI,
        timeout: 15_000
      },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] }
    },
    ...(extended ? [
      { name: "firefox", use: { ...devices["Desktop Firefox"] } },
      { name: "webkit", use: { ...devices["Desktop Safari"] } },
      { name: "mobile-webkit", use: { ...devices["iPhone 13"] } }
    ] : [])
  ]
});
