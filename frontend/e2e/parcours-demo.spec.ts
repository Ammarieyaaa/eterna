/**
 * Parcours de démo, de bout en bout (CI-05) :
 * connexion archiveuse → dépôt → préparation → relecture des sous-titres → signature →
 * déconnexion → recherche → fiche → licence → confirmation.
 *
 * Prérequis : la pile tourne (`docker compose up -d --build`) avec `MODE_DEMO=true` et
 * `MODELES_SIMULES=true`, les comptes de démonstration sont créés (`python -m app.seed`),
 * et `ffmpeg` est installé ici. Sur une base déjà utilisée, repartir de zéro
 * (`docker compose down -v`) : la recherche cherche la séquence de ce test seulement.
 *
 * Aucun média réel : la vidéo est générée par ffmpeg (mire + sinusoïde) dans un dossier
 * temporaire, puis supprimée avec lui.
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env.E2E_MOT_DE_PASSE ?? "demo-e2e-ci";
const ARCHIVEUSE = { courriel: "amel.haddad@exemple.org", nom: "Amel Haddad" };
const CREATEUR = { courriel: "nadia.benali@exemple.org" };
const TITRE_ARCHIVE = "Médina de Tunis, 1990";
// Première phrase de la transcription simulée : c'est aussi le titre de la séquence.
const TITRE_SEQUENCE = "Le marché de la médina ouvre très tôt le matin";
const DUREE_VIDEO_S = 40;

/** Vidéo de test : mire et son généré, ni image ni voix réelles. */
function genererVideo(dossier: string): string {
  const chemin = join(dossier, "demo.mp4");
  try {
    execFileSync(
      process.env.FFMPEG ?? "ffmpeg",
      ["-y", "-loglevel", "error"]
        .concat(["-f", "lavfi", "-i", `testsrc=duration=${DUREE_VIDEO_S}:size=640x360:rate=10`])
        .concat(["-f", "lavfi", "-i", `sine=frequency=440:duration=${DUREE_VIDEO_S}`])
        .concat(["-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", chemin]),
      { stdio: "pipe" },
    );
  } catch (erreur) {
    throw new Error(`ffmpeg est nécessaire pour générer la vidéo de test : ${String(erreur)}`);
  }
  expect(statSync(chemin).size).toBeGreaterThan(10_000);
  return chemin;
}

async function seConnecter(page: Page, courriel: string) {
  await page.getByLabel("E-mail").fill(courriel);
  await page.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

test("parcours de démo : déposer, signer, retrouver, obtenir une licence", async ({ page }) => {
  const dossier = mkdtempSync(join(tmpdir(), "eterna-e2e-"));
  try {
    const video = genererVideo(dossier);

    await test.step("L'archiveuse se connecte", async () => {
      await page.goto("/connexion");
      await seConnecter(page, ARCHIVEUSE.courriel);
      await page.waitForURL("**/archiveur");
      await expect(page.getByRole("link", { name: "Déposer une archive" })).toBeVisible();
    });

    await test.step("Elle dépose une courte vidéo, avec les options par défaut de l'IA", async () => {
      await page.getByRole("link", { name: "Déposer une archive" }).click();
      await expect(page.getByRole("heading", { name: "Déposer une archive" })).toBeVisible();
      await page.locator('input[type="file"][accept="video/*,audio/*"]').setInputFiles(video);
      await expect(page.getByLabel("Fichier prêt")).toBeVisible();
      await page.getByLabel("Titre", { exact: true }).fill(TITRE_ARCHIVE);
      await page.getByLabel("Année").fill("1990");
      await page.getByLabel("Lieu").fill("Tunis, Tunisie");
      // « Langues parlées » est une liste à choix multiples (UX-08) : on l'ouvre, on coche, on ferme.
      await page.getByRole("button", { name: /Langues parlées/ }).click();
      await page.getByRole("group", { name: "Langues parlées" }).getByLabel("Français", { exact: true }).check();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("button", { name: /Langues parlées/ })).toContainText(/français/i);
      await page.getByLabel("Je détiens les droits de cette archive").check();
      await page.getByLabel("Les personnes filmées ont donné leur accord").check();
      await page.getByLabel(/conditions de dépôt des archiveurs/).check();
      await page.getByRole("button", { name: "Déposer et lancer la préparation" }).click();
      await page.waitForURL("**/preparation", { timeout: 60_000 });
    });

    // L'identifiant de l'archive est dans l'adresse : /archiveur/archives/<id>/preparation
    const archiveId = new URL(page.url()).pathname.split("/")[3]!;
    expect(archiveId).toMatch(/^[0-9a-f-]{36}$/);

    await test.step("La préparation se termine sans étape en échec", async () => {
      await expect(page.getByRole("link", { name: "Commencer la vérification" })).toBeVisible({
        timeout: 5 * 60_000,
      });
      await expect(page.getByText(/échec/i)).toHaveCount(0);
    });

    await test.step("Règle 9 : rien n'est visible dans la recherche avant la signature", async () => {
      const reponse = await page.request.get("/api/recherche?q=marché");
      expect(reponse.ok()).toBeTruthy();
      expect((await reponse.json()).total).toBe(0);
    });

    await test.step("Elle relit les sous-titres", async () => {
      await page.getByRole("link", { name: "Commencer la vérification" }).click();
      await page.waitForURL("**/verifier/**");
      await page.goto(`/archiveur/archives/${archiveId}/verifier/sous-titres`);
      await expect(page.getByRole("heading", { name: "Corrigez les sous-titres" })).toBeVisible();
      // Une page par séquence et par langue : on relit jusqu'à quitter l'écran des sous-titres.
      for (let i = 0; i < 10 && page.url().includes("/verifier/sous-titres"); i++) {
        await page.getByLabel("J'ai relu les sous-titres de cette séquence").check();
        await page.getByRole("button", { name: "Valider et continuer" }).click();
        await page.waitForTimeout(500);
      }
      expect(page.url()).not.toContain("/verifier/sous-titres");
    });

    await test.step("Elle signe : cases, nom, code du mode démo", async () => {
      await page.goto(`/archiveur/archives/${archiveId}/verifier/signer`);
      await expect(page.getByRole("heading", { name: "Signez et publiez" })).toBeVisible();
      // Les étapes que l'archiveuse n'a pas encore validées, une case chacune (règle 8).
      const cases = page.getByRole("group", { name: "Vérifications à confirmer" }).getByRole("checkbox");
      for (const caseAcocher of await cases.all()) await caseAcocher.check();
      await page.getByLabel("Je certifie l'exactitude de ces informations").check();
      await expect(page.getByLabel("Votre nom complet")).toHaveValue(ARCHIVEUSE.nom);
      await page.getByRole("button", { name: "Recevoir le code" }).click();
      await expect(page.getByText(/Mode démo : code simulé/)).toBeVisible();
      // Le code arrive par e-mail (A5) ; en mode démo, il est déjà rempli.
      await expect(page.getByLabel(/Code reçu par e-mail/)).toHaveValue(/^\d{6}$/);
      const signer = page.getByRole("button", { name: "Signer et publier" });
      await expect(signer).toBeEnabled();
      await signer.click();
      await page.waitForURL(/publiee/, { timeout: 30_000 });
    });

    await test.step("Elle se déconnecte", async () => {
      await page.goto("/archiveur");
      // Maquette C1 : « Se déconnecter » est dans le menu du compte, en haut à droite.
      await page.getByRole("banner").locator('button[aria-haspopup="menu"]').click();
      await page.getByRole("menuitem", { name: "Se déconnecter" }).click();
      await page.waitForURL((url) => !url.pathname.startsWith("/archiveur"));
      const moi = await page.request.get("/api/comptes/moi");
      expect(moi.status()).toBe(401);
    });

    await test.step("Un visiteur retrouve la séquence par une recherche en langage naturel", async () => {
      await page.goto("/");
      await page.getByRole("searchbox").first().fill("un marché à Tunis");
      await page.keyboard.press("Enter");
      await page.waitForURL("**/recherche?**");
      await expect(page.getByText("1 séquence trouvée")).toBeVisible();
      await page.getByRole("link", { name: new RegExp(TITRE_SEQUENCE) }).first().click();
    });

    await test.step("La fiche dit que le texte vient de l'IA et n'est pas encore relu", async () => {
      await expect(page.getByRole("heading", { level: 1, name: TITRE_SEQUENCE })).toBeVisible();
      await expect(page.getByText("Texte proposé par l'IA", { exact: false })).toBeVisible();
      await page.getByRole("link", { name: "Choisir une licence" }).click();
    });

    await test.step("Il choisit une licence ; le paiement demande un compte créateur", async () => {
      await expect(page.getByRole("heading", { name: "Choisir votre licence" })).toBeVisible();
      await page.getByLabel(/conditions de la licence/).check();
      await page.getByRole("button", { name: "Continuer vers le paiement" }).click();
      await page.waitForURL("**/connexion?**");
      await seConnecter(page, CREATEUR.courriel);
      await page.waitForURL("**/sequences/*/licence");
      await page.getByLabel(/conditions de la licence/).check();
      await page.getByRole("button", { name: "Continuer vers le paiement" }).click();
      await page.waitForURL("**/paiement/*");
    });

    await test.step("Paiement simulé, puis confirmation de la licence", async () => {
      await expect(page.getByText(/simulé/).first()).toBeVisible();
      await page.getByRole("button", { name: /^Payer/ }).click();
      await page.waitForURL("**/licences/*/confirmation");
      await expect(page.getByRole("heading", { name: "Licence obtenue" })).toBeVisible();
      await expect(page.getByRole("link", { name: /Attestation de licence/ })).toBeVisible();
    });
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
});
