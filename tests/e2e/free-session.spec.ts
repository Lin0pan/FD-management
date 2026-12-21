import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { faker } from "@faker-js/faker";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { de } from "@/i18n/de";
import { foldName } from "@/domain/customer/nameSearch";
import { formatEuroAmount } from "@/domain/money";
import { hydrated } from "./day";
import { SHARED } from "./registers";
import { releaseNumbers } from "./seeding";
import { endSession, endSessionInHook, startSession } from "./session";

/**
 * „Kostenlose Ausgabe" (`tasks/prd-us-47-free-distribution-session.md`).
 *
 * The checkbox is ticked or not at the start and never afterwards, so what this file proves is that
 * the tick reaches the afternoon and the afternoon reaches the hand-out: a session started with the
 * box ticked records its hand-outs at nothing, one started without it is ordinary, and the box is
 * never proposed from the afternoon before.
 *
 * One household on 371, a band no other spec owns: **odd and therefore RED** (US-31), which is the
 * group every afternoon here serves.
 *
 * Runs on the real clock, like `session.spec.ts`: it pins nothing and states no price the policy in
 * force decides — a free hand-out is 0,00 € whatever an earlier file left in force.
 */

// A fixed seed so a failure is reproducible; only names and addresses come from Faker.
faker.seed(20261221);

const NOW = new Date();
/** A year out, so the household is clear to serve whenever this suite runs. */
const VALID_CERTIFICATE = new Date(NOW.getTime() + 365 * 24 * 60 * 60 * 1000);
/** Born well before 13 years ago: a grown-up on any day this spec could run. */
const GROWN_UP_BIRTH_DATE = "1985-02-11";

const NUMBERS = {
  /** RED: served at a free afternoon. */
  served: 371,
} as const;

/** The database the built app is running against — the same file, opened a second time. */
const prisma = new PrismaClient({ datasourceUrl: `file:${resolve(SHARED.database)}` });

/** Insert one active household with a grown-up, a current certificate and one printed card. */
async function seedHousehold(customerNumber: number): Promise<number> {
  const lastName = faker.person.lastName();
  const firstName = faker.person.firstName();
  const birthDate = new Date(`${GROWN_UP_BIRTH_DATE}T00:00:00.000Z`);

  // Idempotent, so a CI retry can re-run this block (tests/e2e/seeding.ts).
  await releaseNumbers(prisma, customerNumber);

  const customer = await prisma.customer.create({
    data: {
      customerNumber,
      firstName,
      lastName,
      firstNameFolded: foldName(firstName),
      lastNameFolded: foldName(lastName),
      birthDate,
      street: faker.location.street(),
      houseNumber: faker.location.buildingNumber(),
      zip: faker.location.zipCode("#####"),
      city: faker.location.city(),
      status: "ACTIVE",
      reminderCount: 0,
      notes: "",
      householdMembers: { create: [{ firstName, lastName, birthDate }] },
      certificates: {
        create: { type: "Jobcenter-Bescheid", validUntil: VALID_CERTIFICATE, recordedAt: NOW },
      },
      cards: {
        create: {
          customerNumber,
          index: 1,
          issuedAt: NOW,
          printedAt: NOW,
          reason: "FIRST_ISSUE",
          // Matching the seeded household, so nothing here joins the cards-due list (US-13).
          grownUpsAtIssue: 1,
          childrenAtIssue: 0,
        },
      },
    },
    select: { id: true },
  });

  return customer.id;
}

/** Whether the afternoon now running was started free, read straight out of SQLite. */
async function runningIsFree(): Promise<boolean | null> {
  const running = await prisma.distributionSession.findFirst({
    where: { endedAt: null, discardedAt: null },
    select: { free: true },
  });
  return running?.free ?? null;
}

/** Type a number at the counter and press Enter, exactly as staff do it. */
async function lookUp(page: Page, customerNumber: number): Promise<void> {
  await page.goto("/ausgabe");
  await page.getByTestId("counter-input").fill(String(customerNumber));
  await page.getByTestId("counter-input").press("Enter");
  await expect(page).toHaveURL(new RegExp(`nummer=${customerNumber}`));
}

test.describe.configure({ mode: "serial" });

test.describe("Kostenlose Ausgabe", () => {
  let served: number;

  test.beforeAll(async ({ browser, baseURL }) => {
    // The real clock: a pinned day an earlier file forgot would date this afternoon in its past.
    rmSync(SHARED.now, { force: true });
    served = await seedHousehold(NUMBERS.served);
    // A retry replays this block against whatever the failed attempt left running.
    await endSessionInHook({ browser, baseURL });
  });

  test.afterAll(async ({ browser, baseURL }) => {
    // A session left running is state the file sorting after this one would inherit.
    await endSessionInHook({ browser, baseURL });
    await prisma.$disconnect();
  });

  test("offers „Kostenlose Ausgabe“ unticked, with the hint that it is final", async ({ page }) => {
    await page.goto("/ausgabe");
    const box = page.getByRole("checkbox", { name: de.distribution.session.start.freeLabel });
    await expect(box).not.toBeChecked();
    await expect(box).toHaveAccessibleDescription(de.distribution.session.start.freeHint);
  });

  test("records a hand-out at a free afternoon at nothing", async ({ page }) => {
    await startSession(page, "RED", { free: true });
    expect(await runningIsFree()).toBe(true);

    await lookUp(page, NUMBERS.served);
    await expect(page.getByTestId("serve-amount")).toHaveValue(formatEuroAmount(0));
    await page.getByTestId("serve-button").click();
    await expect(page.getByTestId("serve-recorded-confirmation")).toBeVisible();

    const handOuts = await prisma.distributionRecord.findMany({
      where: { customerId: served },
      select: { priceCents: true, paidCents: true },
    });
    expect(handOuts).toEqual([{ priceCents: 0, paidCents: 0 }]);

    await endSession(page);
  });

  test("starts an ordinary afternoon unticked, even after a free one", async ({ page }) => {
    await page.goto("/ausgabe");
    const box = page.getByTestId("session-free");
    await hydrated(page.getByTestId("session-start-submit"));
    // Not proposed from the afternoon before, unlike the groups.
    await expect(box).not.toBeChecked();

    await startSession(page, "RED");
    expect(await runningIsFree()).toBe(false);
    await endSession(page);
  });
});
