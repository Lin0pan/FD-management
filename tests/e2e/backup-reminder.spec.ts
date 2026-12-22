import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { de } from "@/i18n/de";
import { clearRegister } from "@/infrastructure/prisma/test-support";
import { hydrated } from "./day";
import { ISOLATED } from "./registers";
import { endSession, endSessionInHook, startSession } from "./session";

/**
 * The reminder that a backup is due, on the start page and beside the afternoon just ended
 * (`tasks/prd-us-48-datensicherung.md` §US-48.8).
 *
 * **It owns a register** (`ISOLATED_SPECS`): „Noch keine Sicherung." is a claim about every backup
 * the register was ever given, and a spec on the shared one could not know who backed it up first.
 * Its `beforeAll` takes the `backup.created` entries out, which is also what lets a CI retry replay
 * the block.
 *
 * **It runs on the real clock**: the backup is recorded at the real now, so a pinned instant would
 * date the afternoon after it before it. Backing up and ending are seconds apart, hence „heute".
 */

const prisma = new PrismaClient({ datasourceUrl: `file:${resolve(ISOLATED.database)}` });

const reminder = (page: Page) => page.getByTestId("backup-reminder");

test.describe.configure({ mode: "serial" });

test.describe("Datensicherung fällig", () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    rmSync(ISOLATED.now, { force: true });
    await endSessionInHook({ browser, baseURL });
    await clearRegister(prisma);
    await prisma.auditEntry.deleteMany({ where: { what: "backup.created" } });
  });

  test.afterAll(async ({ browser, baseURL }) => {
    await endSessionInHook({ browser, baseURL });
    await prisma.$disconnect();
  });

  test("says on the start page that no backup was ever made", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByTestId("backup-reminder-text")).toHaveText(
      de.settings.backup.reminder({ kind: "NEVER" }),
    );
    const link = page.getByTestId("backup-reminder-link");
    await expect(link).toHaveText(de.settings.backup.create);
    await expect(link).toHaveAttribute("href", "/einstellungen#datensicherung");
  });

  test("is gone from the start page once a backup has been taken", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("backup-reminder-link").click();
    await expect(page).toHaveURL(/\/einstellungen#datensicherung$/);

    await hydrated(page.getByTestId("backup-create"));
    const download = page.waitForEvent("download");
    await page.getByTestId("backup-create").click();
    await download;
    await expect(page.getByTestId("backup-last")).not.toHaveText(de.settings.backup.noBackupYet);

    await page.goto("/");
    await expect(reminder(page)).toHaveCount(0);
  });

  test("is back, on the ending and on the start page, once an afternoon has ended", async ({
    page,
  }) => {
    const sentence = de.settings.backup.reminder({ kind: "DUE", sessionsEnded: 1, daysSince: 0 });

    await startSession(page, "RED");
    // Nothing has ended yet: a running afternoon is not one the backup is missing.
    await page.goto("/");
    await expect(reminder(page)).toHaveCount(0);

    await endSession(page);
    const lastSession = page.getByTestId("last-session");
    await expect(lastSession.getByTestId("backup-reminder-text")).toHaveText(sentence);
    await expect(lastSession.getByTestId("backup-reminder-link")).toHaveAttribute(
      "href",
      "/einstellungen#datensicherung",
    );

    await page.goto("/");
    await expect(page.getByTestId("backup-reminder-text")).toHaveText(sentence);
  });
});
