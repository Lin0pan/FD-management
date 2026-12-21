import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { faker } from "@faker-js/faker";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { de } from "@/i18n/de";
import { foldName } from "@/domain/customer/nameSearch";
import { balanceKind } from "@/domain/distribution/balance";
import { formatEuroAmount, formatEuros } from "@/domain/money";
import { hydrated } from "./day";
import { SHARED } from "./registers";
import { releaseNumbers, seedEndedSession } from "./seeding";
import { endSession, endSessionInHook, startSession } from "./session";

/**
 * „Kostenlose Ausgabe" (`tasks/prd-us-47-free-distribution-session.md`).
 *
 * The checkbox is ticked or not at the start and never afterwards, so what this file proves is that
 * the tick reaches the afternoon and the afternoon reaches the hand-out: a session started with the
 * box ticked records its hand-outs at nothing, one started without it is ordinary, and the box is
 * never proposed from the afternoon before. At the counter a free afternoon takes no money, not
 * even an old debt, and leaves the balance where it stood (US-47.6). Read back, it is summed up as
 * free rather than as „0,00 € eingenommen" (US-47.7), and a household's history reads the hand-out as
 * free and settled rather than as a shortfall against its debt (US-47.8).
 *
 * Households on 371, 373 and 375, a band no other spec owns: **odd and therefore RED** (US-31), which is
 * the group every afternoon here serves.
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
  /** RED: owes {@link DEBT_CENTS} from an ordinary afternoon long ago. */
  inDebt: 373,
  /** RED: owes {@link DEBT_CENTS} too, and keeps the hand-out of a free afternoon in its history. */
  servedInDebt: 375,
} as const;

/** 2,00 € paid of 5,00 € asked, at an afternoon well before any this spec holds. */
const DEBT_CENTS = 300;
const OLD_AFTERNOON = new Date("2025-01-02T14:00:00.000Z");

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

/** {@link seedHousehold}, owing {@link DEBT_CENTS} from a seeded past afternoon. */
async function seedHouseholdInDebt(customerNumber: number): Promise<number> {
  const customerId = await seedHousehold(customerNumber);
  await prisma.distributionRecord.create({
    data: {
      customerId,
      sessionId: await seedEndedSession(prisma, { at: OLD_AFTERNOON, groups: "RED" }),
      date: OLD_AFTERNOON,
      showedUp: true,
      priceCents: 500,
      paidCents: 500 - DEBT_CENTS,
    },
  });
  return customerId;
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
  let servedInDebt: number;

  test.beforeAll(async ({ browser, baseURL }) => {
    // The real clock: a pinned day an earlier file forgot would date this afternoon in its past.
    rmSync(SHARED.now, { force: true });
    served = await seedHousehold(NUMBERS.served);
    await seedHouseholdInDebt(NUMBERS.inDebt);
    servedInDebt = await seedHouseholdInDebt(NUMBERS.servedInDebt);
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
  });

  test("sums a free afternoon up as free, on ending and wherever it is read back", async ({
    page,
  }) => {
    const summary = de.distribution.session.last.summary(1, 0, true);
    const running = await prisma.distributionSession.findFirstOrThrow({
      where: { endedAt: null, discardedAt: null },
      select: { id: true },
    });
    const row = page.locator(`[data-testid="past-session-row"][data-session-id="${running.id}"]`);

    // The running row at the top of the overview already says it.
    await page.goto("/ausgabetermine");
    await expect(row.getByTestId("past-session-total")).toHaveText(
      de.distribution.pastSessions.free,
    );

    await page.goto("/ausgabe");
    await hydrated(page.getByTestId("session-end-open"));
    await page.getByTestId("session-end-open").click();
    await expect(page.getByTestId("session-end-confirm")).toHaveText(summary);
    await page.getByTestId("session-end-submit").click();

    // The real clock: this afternoon ended last of all, so it is the one „Letzte Ausgabe" shows.
    await expect(page.getByTestId("last-session-summary")).toHaveText(summary);

    await page.goto("/ausgabetermine");
    await expect(row.getByTestId("past-session-total")).toHaveText(
      de.distribution.pastSessions.free,
    );

    await row.getByTestId("past-session-link").click();
    await expect(page.getByTestId("session-detail-summary")).toHaveText(summary);
    await expect(page.getByTestId("session-household-row")).toHaveCount(1);
    await expect(page.getByTestId("session-household-paid")).toHaveText(formatEuros(0));
  });

  test("takes no money at a free afternoon, not even a debt, and leaves the balance", async ({
    page,
  }) => {
    const debt = de.customers.derived.balanceValue(balanceKind(-DEBT_CENTS), -DEBT_CENTS);
    const zero = formatEuroAmount(0);
    await startSession(page, "RED", { free: true });
    await expect(page.getByTestId("session-groups-free")).toHaveText(de.distribution.session.free);

    await page.goto("/");
    await expect(page.getByTestId("running-session-groups-free")).toHaveText(
      de.distribution.session.free,
    );

    // From here on one page load: the write is followed on the panels it reaches (CLAUDE.md).
    await lookUp(page, NUMBERS.inDebt);
    await expect(page.getByTestId("counter-amount-to-pay")).toHaveText(
      de.distribution.serve.asked(0),
    );
    await expect(page.getByTestId("serve-amount")).toHaveValue(zero);
    await expect(page.getByTestId("serve-amount")).toBeDisabled();
    await expect(page.getByTestId("counter-balance")).toContainText(debt);
    // The regular price appears nowhere, the list under the counter included.
    await expect(
      page.locator(`[data-customer-number="${NUMBERS.inDebt}"]`).getByTestId("customer-row-price"),
    ).toHaveText(formatEuros(0));

    await hydrated(page.getByTestId("serve-button"));
    await page.getByTestId("serve-button").click();
    await expect(page.getByTestId("serve-recorded-confirmation")).toBeVisible();
    await expect(page.getByTestId(`served-${NUMBERS.inDebt}`)).toBeVisible();

    // Back to the household by its row, as staff do to correct it.
    await page.getByTestId(`group-member-${NUMBERS.inDebt}`).click();
    await expect(page.getByTestId("correct-amount")).toHaveValue(zero);
    await expect(page.getByTestId("correct-amount")).toBeDisabled();
    await expect(page.getByTestId("correct-save")).toBeDisabled();
    await expect(page.getByTestId("counter-balance")).toContainText(debt);
    await expect(page.getByTestId("serve-error")).toHaveCount(0);

    await page.getByTestId("correct-remove-open").click();
    await page.getByTestId("correct-remove").click();
    await expect(page.getByTestId("serve-removed-confirmation")).toBeVisible();
    await expect(page.getByTestId("serve-amount")).toBeDisabled();
    await expect(page.getByTestId("counter-balance")).toContainText(debt);

    await endSession(page);
  });

  test("reads a free hand-out in the history as free and settled, the debt untouched", async ({
    page,
  }) => {
    const debt = de.customers.derived.balanceValue(balanceKind(-DEBT_CENTS), -DEBT_CENTS);
    await startSession(page, "RED", { free: true });
    await lookUp(page, NUMBERS.servedInDebt);
    await hydrated(page.getByTestId("serve-button"));
    await page.getByTestId("serve-button").click();
    await expect(page.getByTestId("serve-recorded-confirmation")).toBeVisible();
    await endSession(page);

    await page.goto(`/kunden/${servedInDebt}`);
    await expect(page.getByTestId("record-balance")).toHaveText(debt);
    await page.getByTestId("history-open").click();
    await expect(page.getByTestId("history-row")).toHaveCount(2);

    // Newest first: the free afternoon, then the old one that left the debt.
    const free = page.getByTestId("history-row").first();
    await expect(free.getByTestId("history-asked")).toHaveText(de.customers.record.historyFree);
    await expect(free.getByTestId("history-paid")).toContainText(formatEuros(0));
    await expect(free.getByTestId("history-standing")).toHaveText(
      de.customers.record.historyStanding("EXACT", 0),
    );
    await expect(free.getByTestId("history-price")).toHaveText(formatEuros(0));

    const old = page.getByTestId("history-row").last();
    await expect(old.getByTestId("history-standing")).toHaveText(
      de.customers.record.historyStanding("SHORT", -DEBT_CENTS),
    );
  });

  test("starts an ordinary afternoon unticked, even after a free one", async ({ page }) => {
    await page.goto("/ausgabe");
    const box = page.getByTestId("session-free");
    await hydrated(page.getByTestId("session-start-submit"));
    // Not proposed from the afternoon before, unlike the groups.
    await expect(box).not.toBeChecked();

    await startSession(page, "RED");
    expect(await runningIsFree()).toBe(false);
    await expect(page.getByTestId("session-groups")).toBeVisible();
    await expect(page.getByTestId("session-groups-free")).toHaveCount(0);
    await endSession(page);
    // An ordinary afternoon reads exactly as before.
    await expect(page.getByTestId("last-session-summary")).toHaveText(
      de.distribution.session.last.summary(0, 0, false),
    );
  });
});
