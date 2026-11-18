import { defineConfig, devices } from "@playwright/test";

/**
 * Test de bout en bout du parcours de démo (CI-05).
 * Il joue contre la pile lancée par `docker compose up -d --build` : interface sur le port 3000.
 * En cas d'échec, captures, vidéo et trace restent dans `test-results/` (artefact de la CI).
 */
export default defineConfig({
  testDir: "./e2e",
  // Le parcours entier : préparation de l'archive comprise.
  timeout: 10 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  outputDir: "test-results",
  use: {
    baseURL: process.env.E2E_URL ?? "http://localhost:3000",
    locale: "fr-FR",
    timezoneId: "Africa/Tunis",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
