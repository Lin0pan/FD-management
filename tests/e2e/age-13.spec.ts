import { rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { faker } from "@faker-js/faker";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { de } from "@/i18n/de";
import { germanDate } from "@/i18n/format";
import { foldName } from "@/domain/customer/nameSearch";
import { SHARED } from "./registers";
import { releaseNumbers } from "./seeding";
import { endSessionInHook, sessionHousehold, startSessionInHook } from "./session";

/**
 * A child turns 13 and every number that depends on it follows
 * (`tasks/prd-us-13-age-13-reclassification.md` §US-13.5).
 *
 * Each piece is proved in isolation. What none of them can see is the claim the story makes —
 * *nobody did anything, and the numbers changed anyway* — so this spec reads the derived figures off
 * the record, moves the app's today past the birthday, reloads the same screen, and watches the
 * counts and the price move while the egg count stays.
 *
 * **The absence is the substance**, so it is asserted with one Prisma snapshot either side of the
 * clock change: if the new numbers came from a write rather than a derivation, the two differ.
 *
 * The second half is FR-5: a card printed with counts nobody holds any more is *not* a problem to be
 * solved before the household is served, so the stale card is presented at the counter and must
 * still be clear to serve.
 *
 * One household on number 271, three people — the baby is there because the egg allowance counts
 * heads and not ages (US-28), and a household of two would read `0` whatever the rule said.
 */

// A fixed seed so a failure is reproducible; only names and addresses come from Faker. Every date
// stays a literal, because a birthday and a certificate's validity are both dates.
faker.seed(20260728);

/** The file `playwright.config.ts` points `FD_FIXED_NOW_FILE` at, relative to the repo root. */
const NOW_FILE = SHARED.now;

/**
 * The two days this spec is judged on: Thursday 08.01.2026 and Thursday 22.01.2026, both 09:00 UTC.
 *
 * A fortnight apart so the birthday falls between them, and nothing else about them matters any
 * more: what makes the household servable on either side of it is the RED afternoon this file starts
 * once and ends once (US-34). The software never ends a session itself, not even at midnight — so
 * one session spanning both days is a state the suite is entitled to drive, and it holds the group
 * and the calendar still while only the age moves.
 */
const BEFORE_BIRTHDAY = "2026-01-08T09:00:00.000Z";
const AFTER_BIRTHDAY = "2026-01-22T09:00:00.000Z";

/** The number this spec owns. */
const CUSTOMER_NUMBER = 271;

/** The household's card number at a given running index, e.g. `271k2`. */
function card(index: number): string {
  return `${CUSTOMER_NUMBER}k${index}`;
}

/** Born well before 13 years ago: a grown-up on either day. */
const GROWN_UP_BIRTH_DATE = "1985-02-11";
/** The birthdate the whole spec turns on: 12 on 08.01.2026, 13 from 15.01.2026 onwards. */
const CHILD_BIRTH_DATE = "2013-01-15";
/**
 * A baby, and the reason the household is three people rather than two.
 *
 * The egg allowance counts heads and not ages (US-28), so the assertion that a birthday leaves it
 * alone is only worth making about a household that receives eggs at all — under DF's seeded rule a
 * household of two receives none, and `0` either side of the birthday would prove nothing. Three
 * people reach the first step, and stay on it while the counts and the price move.
 */
const BABY_BIRTH_DATE = "2024-03-05";
const CERTIFICATE_VALID_UNTIL = "2027-06-30";

/**
 * What the seeded settings make of each household composition. The **price** moves on the birthday
 * and not only the counts, which is the point: a spec where only the counts changed would pass
 * against an app that derived the counts and stored the money.
 *
 * The **eggs** are the figure that must not move (US-28) — the household is three people on both
 * days, and the rule counts heads.
 */
const BEFORE = { grownUps: "1", children: "2", eggs: "6", price: "4,00 €" };
const AFTER = { grownUps: "2", children: "1", eggs: "6", price: "5,00 €" };

/**
 * The database the built app is running against — the same file, opened a second time.
 *
 * `playwright.config.ts` sets `DATABASE_URL` for the *server*; this process never had one, so the
 * path is taken from `registers.ts` — the one place that knows which engine this run drives, and
 * therefore which register is behind it. It is resolved to an absolute path because a relative
 * SQLite url resolves against the schema directory, not the working directory.
 */
const prisma = new PrismaClient({ datasourceUrl: `file:${resolve(SHARED.database)}` });

/** Make the app believe it is the given instant, for every request until the file is removed. */
function pinNow(instant: string): void {
  writeFileSync(NOW_FILE, instant, "utf8");
}

function utcMidnight(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/**
 * Insert one RED, active household: a grown-up, a child two months short of 13, a baby, a current
 * certificate, and a card printed with the counts the household really had at the issue.
 *
 * @returns the surrogate id the record page is addressed by (the URL takes the id, not the number).
 */
async function seedHousehold(): Promise<number> {
  const lastName = faker.person.lastName();
  const firstName = faker.person.firstName();

  // Idempotent, so a CI retry can re-run this block instead of dying on the

  // unique customer number (tests/e2e/seeding.ts).

  await releaseNumbers(prisma, CUSTOMER_NUMBER);

  const customer = await prisma.customer.create({
    data: {
      customerNumber: CUSTOMER_NUMBER,
      firstName,
      lastName,
      firstNameFolded: foldName(firstName),
      lastNameFolded: foldName(lastName),
      birthDate: utcMidnight(GROWN_UP_BIRTH_DATE),
      street: faker.location.street(),
      houseNumber: faker.location.buildingNumber(),
      zip: faker.location.zipCode("#####"),
      city: faker.location.city(),
      status: "ACTIVE",
      reminderCount: 0,
      notes: "",
      householdMembers: {
        create: [
          { firstName, lastName, birthDate: utcMidnight(GROWN_UP_BIRTH_DATE) },
          {
            firstName: faker.person.firstName(),
            lastName,
            birthDate: utcMidnight(CHILD_BIRTH_DATE),
          },
          {
            firstName: faker.person.firstName(),
            lastName,
            birthDate: utcMidnight(BABY_BIRTH_DATE),
          },
        ],
      },
      certificates: {
        create: {
          type: "Jobcenter-Bescheid",
          validUntil: utcMidnight(CERTIFICATE_VALID_UNTIL),
          recordedAt: utcMidnight("2026-01-02"),
        },
      },
      cards: {
        create: {
          customerNumber: CUSTOMER_NUMBER,
          index: 1,
          issuedAt: utcMidnight("2026-01-02"),
          printedAt: utcMidnight("2026-01-02"),
          reason: "FIRST_ISSUE",
          // Printed before the birthday, and true when it was printed. Everything this spec asserts
          // about the cards-due list follows from this pair going out of date on its own.
          grownUpsAtIssue: 1,
          childrenAtIssue: 2,
        },
      },
    },
    select: { id: true },
  });

  return customer.id;
}

/**
 * Everything the household owns, as one string.
 *
 * Taken either side of the clock change and compared: the counts and the price are supposed to move
 * because they are worked out on the request, so *nothing at all* may differ here.
 * Comparing one snapshot rather than field by field means a write nobody thought to check for — a
 * cached count quietly persisted, an audit entry for a reclassification that is not an event — still
 * fails the spec.
 */
async function snapshotHousehold(id: number): Promise<string> {
  const [customer, members, cards, records, auditEntries] = await Promise.all([
    prisma.customer.findUniqueOrThrow({
      where: { id },
      select: { customerNumber: true, status: true, reminderCount: true },
    }),
    prisma.householdMember.findMany({
      where: { customerId: id },
      orderBy: { id: "asc" },
      select: { birthDate: true },
    }),
    prisma.card.findMany({
      where: { customerId: id },
      orderBy: { index: "asc" },
      select: { index: true, reason: true, grownUpsAtIssue: true, childrenAtIssue: true },
    }),
    prisma.distributionRecord.count({ where: { customerId: id } }),
    prisma.auditEntry.count(),
  ]);
  return JSON.stringify({ customer, members, cards, records, auditEntries });
}

/** Read the record's four derived figures and check them against one of the two expectations. */
async function expectDerived(page: Page, expected: typeof BEFORE): Promise<void> {
  await expect(page.getByTestId("grown-ups")).toHaveText(expected.grownUps);
  await expect(page.getByTestId("children")).toHaveText(expected.children);
  // The one figure that reads the same on both days, asserted beside the three that move: the eggs
  // follow the number of people in the household, and a birthday moves nobody in or out (US-28).
  await expect(page.getByTestId("eggs")).toHaveText(expected.eggs);
  await expect(page.getByTestId("price")).toHaveText(expected.price);
}

/** This household's row on the cards-due list, addressed by the number it owns. */
function dueRow(page: Page): Locator {
  return page.locator(`[data-testid="cards-due-row"][data-customer-number="${CUSTOMER_NUMBER}"]`);
}

/**
 * How many cards the hub's badge says are due.
 *
 * Read rather than asserted outright: the badge counts the whole register, and the other specs
 * sharing `data/e2e.db` may well have left households on the list. What this spec can claim is that
 * a birthday adds exactly one and a reissue takes it away again, so the figure is only ever compared
 * with itself.
 */
async function badgeCount(page: Page): Promise<number> {
  await page.goto("/kunden");
  const badge = await page.getByTestId("cards-due-badge").innerText();
  const count = Number(badge.split(" ")[0]);
  expect(Number.isInteger(count)).toBe(true);
  return count;
}

/** Type a number at the counter and press Enter, exactly as staff do it. */
async function lookUp(page: Page, query: string): Promise<void> {
  await page.goto("/ausgabe");
  await page.getByTestId("counter-input").fill(query);
  await page.getByTestId("counter-input").press("Enter");
  await expect(page).toHaveURL(new RegExp(`nummer=${query}`));
}

test.describe.configure({ mode: "serial" });

test.describe("Umstufung zum 13. Geburtstag", () => {
  let id: number;
  /** The register's cards-due figure before this household joins it. */
  let dueBefore: number;
  /** The household as it stood before the clock moved — nothing here may change afterwards. */
  let beforeSnapshot: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    pinNow(BEFORE_BIRTHDAY);
    id = await seedHousehold();
    // RED, because 271 is odd and that is the whole of the household's group (US-31).
    await startSessionInHook({ browser, baseURL }, "RED");
  });

  test.afterAll(async ({ browser, baseURL }) => {
    // The afternoon goes with the spec: a session left running is state the file sorting after this
    // one would inherit (tests/e2e/session.ts).
    await endSessionInHook({ browser, baseURL });
    // The pinned today goes with the spec: leaving it would freeze January for the settings specs,
    // which save a version stamped *now* and would then assert against the wrong month.
    rmSync(NOW_FILE, { force: true });
    await prisma.$disconnect();
  });

  test("a household with a 12-year-old counts one grown-up and two children", async ({ page }) => {
    await page.goto(`/kunden/${id}`);
    await expectDerived(page, BEFORE);
    await expect(page.getByTestId("card-number")).toHaveText(card(1));

    // The card prints what the household is, so there is nothing to reissue and nothing to note.
    await expect(dueRow(page)).toHaveCount(0);
    await lookUp(page, card(1));
    await expect(page.getByTestId("counter-stale-card")).toHaveCount(0);

    // The card view shows the card as issued, which today is also the household (US-50).
    await page.goto(`/kunden/${id}/karte`);
    await expect(page.getByTestId("grown-ups")).toHaveText(BEFORE.grownUps);
    await expect(page.getByTestId("children")).toHaveText(BEFORE.children);
    await expect(page.getByTestId("card-changed")).toHaveCount(0);

    dueBefore = await badgeCount(page);
    beforeSnapshot = await snapshotHousehold(id);
  });

  test("the numbers follow the 13th birthday with nobody having touched the record", async ({
    page,
  }) => {
    // The only thing that happens between the two readings of the same screen. No form is submitted,
    // no button is pressed, and no row is edited — the app is simply asked again on a later day.
    pinNow(AFTER_BIRTHDAY);

    await page.goto(`/kunden/${id}`);
    await expectDerived(page, AFTER);

    // And the register is byte-for-byte as it was: the three figures above were worked out from the
    // two birthdates on the request, not read from anything a reclassification wrote.
    expect(await snapshotHousehold(id)).toBe(beforeSnapshot);
  });

  test("the card is now printed with counts the household has outgrown", async ({ page }) => {
    await page.goto("/karten-neuausstellung");

    await expect(dueRow(page)).toHaveCount(1);
    const row = dueRow(page);
    await expect(row.getByTestId("cards-due-card-number")).toHaveText(card(1));
    // Both count sets side by side, and the difference named in words rather than as a colour.
    await expect(row.getByTestId("cards-due-counts-on-card")).toHaveText(
      de.customers.derived.countsValue(1, 2),
    );
    await expect(row.getByTestId("cards-due-counts-today")).toHaveText(
      de.customers.derived.countsValue(2, 1),
    );
    await expect(row.getByTestId("cards-due-reason")).toHaveText(de.cardsDue.reasons.AGE_13);

    expect(await badgeCount(page)).toBe(dueBefore + 1);
  });

  test("the card view still shows the card as issued, and says the household changed", async ({
    page,
  }) => {
    await page.goto(`/kunden/${id}/karte`);
    // What DF copy is the card the household holds, so the birthday has not moved it (US-50).
    await expect(page.getByTestId("grown-ups")).toHaveText(BEFORE.grownUps);
    await expect(page.getByTestId("children")).toHaveText(BEFORE.children);
    await expect(page.getByTestId("price")).toHaveCount(0);

    const changed = page.getByTestId("card-changed");
    await expect(changed).toContainText(
      de.customers.cardView.changed(de.customers.derived.countsValue(2, 1)),
    );
    // Outside the part that is copied onto paper.
    await expect(page.getByTestId("customer-card").getByTestId("card-changed")).toHaveCount(0);

    await changed.getByRole("link", { name: de.cardsDue.heading, exact: true }).click();
    await expect(page).toHaveURL(/\/karten-neuausstellung$/);
    await expect(dueRow(page)).toHaveCount(1);
  });

  test("the outdated card is still clear to serve at the counter", async ({ page }) => {
    // Presented exactly as the customer holds it — the piece of card with the old numbers on it.
    await lookUp(page, card(1));

    // FR-5: the verdict is the household's, not the card print's. Nothing about the counts stands
    // between this household and their food.
    await expect(page.getByTestId("counter-verdict")).toHaveAttribute(
      "data-verdict",
      "CLEAR_TO_SERVE",
    );
    await expect(page.getByTestId("serve-button")).toBeEnabled();

    // The figures the hand-out goes by are today's, and the note beside them says which numbers the
    // card still carries — a remark, not a verdict.
    await expect(page.getByTestId("counter-grown-ups")).toHaveText(AFTER.grownUps);
    await expect(page.getByTestId("counter-children")).toHaveText(AFTER.children);
    await expect(page.getByTestId("counter-eggs")).toHaveText(AFTER.eggs);
    await expect(
      sessionHousehold(page, CUSTOMER_NUMBER).getByTestId("customer-row-price"),
    ).toHaveText(AFTER.price);
    await expect(page.getByTestId("counter-stale-card")).toHaveText(
      de.distribution.counter.staleCard(card(1), de.customers.derived.countsValue(1, 2)),
    );
  });

  test("a reissue prints today's counts and takes the household off the list", async ({ page }) => {
    await page.goto("/karten-neuausstellung");
    const row = dueRow(page);

    // The number staff copy onto the new card is named before the write, because the write removes
    // the row that would otherwise have reported it.
    await row.getByTestId("stale-reissue-open").click();
    await expect(row.getByTestId("stale-reissue-confirm")).toHaveText(
      de.customers.reissue.confirm(card(1), card(2)),
    );
    // Printed on the spot, so it never reaches „Karten drucken“ (US-39.5).
    await row.getByTestId("stale-reissue-printed").check();
    await row.getByTestId("stale-reissue-submit").click();

    // The row is gone because the new card prints what the household is, not because anything was
    // ticked off: the list is derived on every read.
    await expect(dueRow(page)).toHaveCount(0);
    await expect(page.getByTestId("stale-reissue-error")).toHaveCount(0);
    expect(await badgeCount(page)).toBe(dueBefore);

    const issued = await prisma.card.findFirstOrThrow({ where: { customerId: id, index: 2 } });
    if (issued.printedAt === null) {
      throw new Error("the ticked reissue should have stored a printed date");
    }
    await page.goto(`/kunden/${id}/karte`);
    await expect(page.getByTestId("card-printed-at")).toHaveText(
      `${de.customers.cardView.printedAt}: ${germanDate(issued.printedAt)}`,
    );
    // The new card was issued with today's counts, so the view has nothing left to say.
    await expect(page.getByTestId("grown-ups")).toHaveText(AFTER.grownUps);
    await expect(page.getByTestId("children")).toHaveText(AFTER.children);
    await expect(page.getByTestId("card-changed")).toHaveCount(0);

    await page.goto(`/kunden/${id}`);
    await expect(page.getByTestId("card-number")).toHaveText(card(2));
    await expectDerived(page, AFTER);

    // The new card is the valid one and it says the right thing, so the counter has no note left to
    // make — and the household is served on exactly the same figures as before the reissue.
    await lookUp(page, card(2));
    await expect(page.getByTestId("counter-verdict")).toHaveAttribute(
      "data-verdict",
      "CLEAR_TO_SERVE",
    );
    await expect(page.getByTestId("counter-stale-card")).toHaveCount(0);
    await expect(
      sessionHousehold(page, CUSTOMER_NUMBER).getByTestId("customer-row-price"),
    ).toHaveText(AFTER.price);
  });
});
