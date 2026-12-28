import { existsSync, readdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { faker } from "@faker-js/faker";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { foldName } from "@/domain/customer/nameSearch";
import { de } from "@/i18n/de";
import { clearRegister } from "@/infrastructure/prisma/test-support";
import { fillDay, fillSticky, hydrated } from "./day";
import { fillCertificateType } from "./registration-form";
import { ROUND_TRIP, ROUND_TRIP_SAFETY_COPIES } from "./registers";
import { endSession, endSessionInHook, startSession } from "./session";

/**
 * Backing up and restoring, the whole routine (`tasks/prd-us-48-datensicherung.md` §US-48.10):
 * download a backup, change the register, check the file, restore it, and find the register as the
 * backup had it after the software has restarted itself.
 *
 * **It has a server of its own, under the watchdog** (`ROUND_TRIP`, `playwright.config.ts`): a
 * restore stops the server on purpose, which would take every other spec's register down with it,
 * and only `scripts/start.mjs` starts it again.
 *
 * **Every read of the register opens a fresh connection** ({@link inRegister}): the restore renames
 * another file over the register, and a client held across that would go on reading the old one.
 *
 * It runs on the real clock: a backup is dated at the real now, and the summary's date is read back
 * off the screen rather than predicted.
 */

faker.seed(20261222);

/** The two households the backup is taken of. Synthetic, as every fixture here. */
const SEEDED = [11, 13];
const GROWN_UP_BIRTH_DATE = "1979-04-02";
const CERTIFICATE_VALID_UNTIL = "2030-12-31";
const SEEDED_AT = "2026-01-02T00:00:00.000Z";

const BACKUP_FILE_NAME = /^fd-backup_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}_v\d+\.\d+\.\d+\.db$/;

async function inRegister<T>(work: (prisma: PrismaClient) => Promise<T>): Promise<T> {
  const prisma = new PrismaClient({ datasourceUrl: `file:${resolve(ROUND_TRIP.database)}` });
  try {
    return await work(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

/** Who is in the register, and what it has logged — what „leaves everything as it was" compares. */
function registerState(): Promise<string> {
  return inRegister(async (prisma) =>
    JSON.stringify({
      customers: await prisma.customer.findMany({
        orderBy: { id: "asc" },
        select: { id: true, lastName: true },
      }),
      audit: await prisma.auditEntry.count(),
    }),
  );
}

const lastNames = (): Promise<string[]> =>
  inRegister(async (prisma) =>
    (await prisma.customer.findMany({ orderBy: { id: "asc" } })).map((c) => c.lastName),
  );

const register = resolve(ROUND_TRIP.database);

/** No restore staged for the next start. */
function nothingStaged(): void {
  expect(existsSync(`${register}.restore-staged`)).toBe(false);
}

/** Neither a checked candidate nor a staged restore beside the register. */
function nothingWaits(): void {
  expect(existsSync(`${register}.restore-candidate`)).toBe(false);
  nothingStaged();
}

const safetyCopies = (): string[] =>
  existsSync(ROUND_TRIP_SAFETY_COPIES) ? readdirSync(ROUND_TRIP_SAFETY_COPIES) : [];

/**
 * A `goto` that aborts the `router.refresh()` after „Jetzt sichern" is interrupted by Next reloading
 * the page it was on. That reload is waited out, and the `goto` made again.
 */
async function goTo(page: Page, url: string): Promise<void> {
  await page.goto(url).catch(async (error: unknown) => {
    if (!(error instanceof Error && error.message.includes("interrupted by another navigation"))) {
      throw error;
    }
    await page.waitForLoadState();
    await page.goto(url);
  });
}

async function openPanel(page: Page): Promise<void> {
  // Without the `#datensicherung` the link uses: from that very URL, a `goto` to it only scrolls.
  await goTo(page, "/einstellungen");
  await hydrated(page.getByTestId("backup-create"));
}

/** „Jetzt sichern", and the file it hands out saved where the spec can upload it again. */
async function backUp(page: Page, testInfo: TestInfo): Promise<{ name: string; path: string }> {
  await openPanel(page);
  const download = page.waitForEvent("download");
  await page.getByTestId("backup-create").click();
  const file = await download;
  const name = file.suggestedFilename();
  const path = testInfo.outputPath(name);
  await file.saveAs(path);
  await expect(page.getByTestId("backup-last")).not.toHaveText(de.settings.backup.noBackupYet);
  return { name, path };
}

/** „Prüfen" on a file, with the form ready to take it. */
async function check(page: Page, file: Parameters<Page["setInputFiles"]>[1]): Promise<void> {
  await openPanel(page);
  await hydrated(page.getByTestId("backup-check"));
  await expect(page.getByTestId("backup-check")).toBeDisabled();
  await page.getByTestId("backup-restore-file").setInputFiles(file);
  await expect(page.getByTestId("backup-choose-file")).toHaveText(
    de.settings.backup.chooseOtherFile,
  );
  await page.getByTestId("backup-check").click();
}

async function registerHousehold(page: Page, lastName: string): Promise<void> {
  await goTo(page, "/kunden/neu");
  await fillSticky(page.locator("#firstName"), faker.person.firstName());
  await fillSticky(page.locator("#lastName"), lastName);
  await fillDay(page.locator("#birthDate"), GROWN_UP_BIRTH_DATE);
  await fillSticky(page.locator("#street"), faker.location.street());
  await fillSticky(page.locator("#houseNumber"), faker.location.buildingNumber());
  await fillCertificateType(page, "Jobcenter-Bescheid");
  await fillDay(page.locator("#certificateValidUntil"), CERTIFICATE_VALID_UNTIL);
  await page.getByRole("button", { name: de.customers.new.submit, exact: true }).click();
  await page.waitForURL(/\/kunden\/\d+(\?|$)/);
}

test.describe.configure({ mode: "serial" });

test.describe("Datensicherung: sichern und einspielen", () => {
  let seededNames: string[];

  test.beforeAll(async ({ browser, baseURL }) => {
    rmSync(ROUND_TRIP.now, { force: true });
    // A CI retry replays this block against whatever the failed attempt left, a restore included.
    await endSessionInHook({ browser, baseURL });
    seededNames = SEEDED.map(() => faker.person.lastName());
    await inRegister(async (prisma) => {
      await clearRegister(prisma);
      for (const [i, customerNumber] of SEEDED.entries()) {
        const lastName = seededNames[i] ?? "";
        const firstName = faker.person.firstName();
        await prisma.customer.create({
          data: {
            customerNumber,
            firstName,
            lastName,
            firstNameFolded: foldName(firstName),
            lastNameFolded: foldName(lastName),
            birthDate: new Date(`${GROWN_UP_BIRTH_DATE}T00:00:00.000Z`),
            street: faker.location.street(),
            houseNumber: faker.location.buildingNumber(),
            zip: "33129",
            city: "Delbrück",
            status: "ACTIVE",
            householdMembers: {
              create: {
                firstName,
                lastName,
                birthDate: new Date(`${GROWN_UP_BIRTH_DATE}T00:00:00.000Z`),
              },
            },
            certificates: {
              create: {
                type: "Jobcenter-Bescheid",
                validUntil: new Date(`${CERTIFICATE_VALID_UNTIL}T00:00:00.000Z`),
                recordedAt: new Date(SEEDED_AT),
              },
            },
            cards: {
              create: {
                customerNumber,
                index: 1,
                issuedAt: new Date(SEEDED_AT),
                printedAt: new Date(SEEDED_AT),
                reason: "FIRST_ISSUE",
                grownUpsAtIssue: 1,
                childrenAtIssue: 0,
              },
            },
          },
        });
      }
    });
  });

  test.afterAll(async ({ browser, baseURL }) => {
    await endSessionInHook({ browser, baseURL });
  });

  test("refuses a file that is not a backup, and keeps nothing of it", async ({ page }) => {
    await check(page, {
      name: "kundenliste.db",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("Kundennummer;Name;Adresse\n11;Muster;Weg 1\n"),
    });

    await expect(page.getByTestId("backup-check-error")).toHaveText(
      de.settings.backup.errors.notADatabase,
    );
    await expect(page.getByTestId("backup-file-name")).toHaveText("kundenliste.db");
    nothingWaits();
  });

  test("„Abbrechen“ after a check leaves everything as it was", async ({ page }, testInfo) => {
    const backup = await backUp(page, testInfo);
    const before = await registerState();

    await check(page, backup.path);
    await expect(page.getByTestId("backup-check-summary")).toBeVisible();
    await page.getByTestId("backup-restore-cancel").click();

    await expect(page.getByTestId("backup-check")).toBeVisible();
    await expect(page.getByTestId("backup-check-summary")).toHaveCount(0);
    expect(await registerState()).toBe(before);
    nothingWaits();
  });

  test("refuses the restore when an afternoon has started since the check", async ({
    page,
  }, testInfo) => {
    const backup = await backUp(page, testInfo);
    await check(page, backup.path);
    await expect(page.getByTestId("backup-restore")).toBeEnabled();

    const other = await page.context().newPage();
    await startSession(other, "RED");
    await page.getByTestId("backup-restore").click();

    await expect(page.getByTestId("backup-restore-error")).toHaveText(
      de.settings.backup.errors.sessionRunning,
    );
    // The checked file stays, so the same one can be restored once the afternoon has ended.
    nothingStaged();

    // Checked while it runs, the screen says so before anything is pressed.
    await check(page, backup.path);
    await expect(page.getByTestId("backup-restore-session-running")).toHaveText(
      de.settings.backup.errors.sessionRunning,
    );
    await expect(page.getByTestId("backup-restore")).toBeDisabled();
    await page.getByTestId("backup-restore-cancel").click();
    await expect(page.getByTestId("backup-check")).toBeVisible();
    nothingWaits();

    await endSession(other);
    await other.close();
  });

  test("brings the register back to the backup's state after the restart", async ({
    page,
  }, testInfo) => {
    const backup = await backUp(page, testInfo);
    expect(backup.name).toMatch(BACKUP_FILE_NAME);

    const newcomer = faker.person.lastName();
    await registerHousehold(page, newcomer);
    expect(await lastNames()).toContain(newcomer);

    await check(page, backup.path);
    const summary = page.getByTestId("backup-check-summary").locator("p").first();
    // The date is the backup's own, read back rather than predicted: the real clock wrote it. The
    // newcomer is not counted — the backup was taken before them.
    await expect(summary).toContainText(`· ${SEEDED.length} Haushalte ·`);
    const backupDate = /^Stand vom (.+?) · /.exec(await summary.innerText())?.[1];
    expect(backupDate).toBeDefined();
    const takenAt = backupDate ?? "";

    const copiesBefore = safetyCopies();
    await page.getByTestId("backup-restore").click();
    await expect(page.getByTestId("backup-restored")).toHaveText(de.settings.backup.restored, {
      timeout: 90_000,
    });

    const names = await lastNames();
    expect(names).not.toContain(newcomer);
    expect(names).toEqual(expect.arrayContaining(seededNames));
    await page.reload();
    await expect(page.getByTestId("backup-last")).toHaveText(
      de.settings.backup.lastBackup(takenAt),
    );
    expect(safetyCopies().filter((name) => !copiesBefore.includes(name))).toHaveLength(1);
    nothingWaits();
  });
});
