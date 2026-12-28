import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: process.env.CLIENTOPS_URL || "http://127.0.0.1:8080",
    channel: process.env.CHROME_CHANNEL || "chrome",
    screenshot: "only-on-failure",
  },
});
