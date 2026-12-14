import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
/** The same site with two-factor sign-in switched on. */
export const CODES_PORT = 3101;
export const TERMII_PORT = 3102;

// Runs the production build against the disposable test database. Run `npm run build` first.
export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  workers: 1,
  reporter: [["list"]],
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: [{ command: `node tests/fake-termii.mjs ${TERMII_PORT}`, url: `http://127.0.0.1:${TERMII_PORT}`, reuseExistingServer: false }, ...[PORT, CODES_PORT].map((port) => ({
    command: `npx next start -p ${port}`,
    url: `http://localhost:${port}/admin/login`,
    reuseExistingServer: false,
    env: { DATABASE_URL: process.env.DATABASE_URL_TEST ?? "", SITE_URL: `http://localhost:${port}`, CONTENT_PREVIEW: "", ADMIN_2FA: port === CODES_PORT ? "1" : "",
      // Set here so that real keys in .env are never used by a test.
      TERMII_URL: `http://127.0.0.1:${TERMII_PORT}`, TERMII_API_KEY: "test-key", TERMII_SENDER: "YAKSA", TERMII_ROUTE: "", TERMII_WHATSAPP_DEVICE: "", TERMII_WHATSAPP_TEMPLATE: "", SMTP_URL: "", MAIL_FROM: "" },
  }))],
});
