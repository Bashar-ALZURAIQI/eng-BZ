import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./browser",
  outputDir: "./test-results/browser",
  timeout: 90000,
  workers: 1,
  reporter: "list",
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3000",
    url: baseURL + "/en",
    reuseExistingServer: !process.env.CI,
    timeout: 90000,
  },
  use: {
    baseURL,
    browserName: "chromium",
    reducedMotion: "reduce",
    actionTimeout: 8000,
  },
});
