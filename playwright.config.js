import { defineConfig, devices } from "@playwright/test";
import { normalizeBasePath } from "./preview-hardening.js";

const basePath = normalizeBasePath(process.env.BASE_PATH);
const baseURL = `http://127.0.0.1:4174${basePath}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command:
      "npm run build && npm run preview -- --host 127.0.0.1 --port 4174 --strictPort --bypass-lock",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
