import { rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { faker } from "@faker-js/faker";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { de } from "@/i18n/de";
import { foldName } from "@/domain/customer/nameSearch";
import { hydrated } from "./day";
import { SHARED } from "./registers";
import { releaseNumbers } from "./seeding";
import { endSessionInHook, sessionHousehold, startSessionInHook } from "./session";

/**
 * „Bei der Ausgabe beachten“ (US-51): switched in the record or at the counter, announced by the
 * counter's banner and the roster's mark, dismissed with „Gesehen“. The banner and the roster share a
 * page with the switch, so every write is asserted on them without navigating (CLAUDE.md, Testing).
 *
 * Four RED households in the 380s, a band no other spec owns.
 */

faker.seed(20261225);

const NOW_FILE = SHARED.now;
const TODAY = "2026-01-08T09:00:00.000Z";

const NUMBERS = { inRecord: 381, atCounter: 383, blocked: 385, archived: 387 } as const;
const NOTE = "neue Karte aushändigen";

const prisma = new PrismaClient({ datasourceUrl: `file:${resolve(SHARED.database)}` });

interface Seed {
  readonly customerNumber: number;
  readonly notes?: string;
  readonly noteAttention?: boolean;
  readonly status?: "ACTIVE" | "BLOCKED" | "ARCHIVED";
}

/** One grown-up with a current certificate and a printed card. @returns the record's id. */
async function seedHousehold({
  customerNumber,
  notes = "",
  noteAttention = false,
  status = "ACTIVE",
}: Seed): Promise<number> {
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  const birthDate = new Date("1985-02-11T00:00:00.000Z");
  const issuedAt = new Date("2026-01-02T00:00:00.000Z");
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
      status,
      blockReason: status === "BLOCKED" ? "Rücksprache mit der Leitung" : null,
      archiveReason: status === "ARCHIVED" ? "Weggezogen" : null,
      archivedAt: status === "ARCHIVED" ? issuedAt : null,
      reminderCount: 0,
      notes,
      noteAttention,
      householdMembers: { create: [{ firstName, lastName, birthDate }] },
      certificates: {
        create: {
          type: "Jobcenter-Bescheid",
          validUntil: new Date("2027-06-30T00:00:00.000Z"),
          recordedAt: issuedAt,
        },
      },
      cards: {
        create: {
          customerNumber,
          index: 1,
          issuedAt,
          printedAt: issuedAt,
          reason: "FIRST_ISSUE",
          grownUpsAtIssue: 1,
          childrenAtIssue: 0,
        },
      },
    },
    select: { id: true },
  });
  return customer.id;
}

async function lookUp(page: Page, customerNumber: number): Promise<void> {
  await page.goto("/ausgabe");
  await page.getByTestId("counter-input").fill(String(customerNumber));
  await page.getByTestId("counter-input").press("Enter");
  await expect(page).toHaveURL(new RegExp(`nummer=${customerNumber}`));
}

/** The stored flag, so a reload is never raced against the save it should show. */
async function storedAttention(id: number): Promise<boolean | undefined> {
  return (await prisma.customer.findUnique({ where: { id }, select: { noteAttention: true } }))
    ?.noteAttention;
}

const banner = (page: Page) => page.getByTestId("note-attention-banner");
const words = de.distribution.counter.noteAttention;

/** A household's row in „Kunden verwalten“ (US-54). */
const listed = (page: Page, customerNumber: number): Locator =>
  page.locator(`[data-testid="customer-row"][data-customer-number="${customerNumber}"]`);

/** The glyph as a screen reader meets it. */
const mark = (within: Locator): Locator =>
  within.getByRole("img", { name: words.heading, exact: true });

const edgeColour = (target: Locator): Promise<string> =>
  target.evaluate((element: Element) => getComputedStyle(element).borderTopColor);

test.describe.configure({ mode: "serial" });

test.describe("Bemerkung beachten", () => {
  const ids: Record<keyof typeof NUMBERS, number> = {
    inRecord: 0,
    atCounter: 0,
    blocked: 0,
    archived: 0,
  };

  test.beforeAll(async ({ browser, baseURL }) => {
    writeFileSync(NOW_FILE, TODAY, "utf8");
    await releaseNumbers(prisma, ...Object.values(NUMBERS));
    ids.inRecord = await seedHousehold({ customerNumber: NUMBERS.inRecord, notes: NOTE });
    ids.atCounter = await seedHousehold({ customerNumber: NUMBERS.atCounter });
    ids.blocked = await seedHousehold({
      customerNumber: NUMBERS.blocked,
      status: "BLOCKED",
      noteAttention: true,
    });
    ids.archived = await seedHousehold({
      customerNumber: NUMBERS.archived,
      status: "ARCHIVED",
      noteAttention: true,
    });
    await startSessionInHook({ browser, baseURL }, "RED");
  });

  test.afterAll(async ({ browser, baseURL }) => {
    await endSessionInHook({ browser, baseURL });
    rmSync(NOW_FILE, { force: true });
    await prisma.$disconnect();
  });

  test("switched on in the record, the counter points at the note without quoting it", async ({
    page,
  }) => {
    const before = await prisma.auditEntry.aggregate({ _max: { id: true } });
    await page.goto(`/kunden/${ids.inRecord}`);
    const recordSwitch = page.getByRole("checkbox", { name: de.customers.record.noteAttention });
    await expect(recordSwitch).not.toBeChecked();

    await hydrated(recordSwitch);
    await recordSwitch.check();
    await expect.poll(() => storedAttention(ids.inRecord)).toBe(true);
    await page.reload();
    await expect(recordSwitch).toBeChecked();

    await lookUp(page, NUMBERS.inRecord);
    await expect(banner(page)).toHaveText(new RegExp(`^${words.heading}\\s*${words.seen}$`));
    await expect(page.getByTestId("counter-notes")).toHaveText(NOTE);
    // Filled after it mounts, so a screen reader hears it with the lookup.
    await expect(page.getByRole("status").filter({ hasText: words.heading })).toHaveCount(1);
    await expect(page.getByTestId(`note-attention-mark-${NUMBERS.inRecord}`)).toBeVisible();
    await expect(page.getByTestId("serve-button")).toBeEnabled();

    const entries = await prisma.auditEntry.findMany({
      where: { id: { gt: before._max.id ?? 0 } },
    });
    expect(entries.map((entry) => entry.what)).toEqual(["customer.noteAttentionOn"]);
  });

  test("„Gesehen“ clears the banner, the switch and the roster mark at once, and keeps the note", async ({
    page,
  }) => {
    const before = await prisma.auditEntry.aggregate({ _max: { id: true } });
    await lookUp(page, NUMBERS.inRecord);

    await hydrated(page.getByTestId("note-attention-seen"));
    await page.getByTestId("note-attention-seen").click();

    await expect(page.getByTestId("counter-name")).toBeVisible();
    await expect(banner(page)).toHaveCount(0);
    await expect(page.getByTestId("note-attention-switch")).not.toBeChecked();
    await expect(sessionHousehold(page, NUMBERS.inRecord)).toBeVisible();
    await expect(page.getByTestId(`note-attention-mark-${NUMBERS.inRecord}`)).toHaveCount(0);
    await expect(page.getByTestId("counter-notes")).toHaveText(NOTE);
    await expect(page.getByTestId("counter-input")).toBeFocused();

    await lookUp(page, NUMBERS.inRecord);
    await expect(page.getByTestId("counter-name")).toBeVisible();
    await expect(banner(page)).toHaveCount(0);

    const entries = await prisma.auditEntry.findMany({
      where: { id: { gt: before._max.id ?? 0 } },
      orderBy: { id: "asc" },
    });
    expect(entries.map((entry) => entry.what)).toEqual(["customer.noteAttentionOff"]);
    for (const entry of entries) {
      expect(`${entry.changedFields} ${entry.why}`).not.toContain(NOTE);
    }
  });

  test("switched on at the counter without a note, the banner stands at once and the record agrees", async ({
    page,
  }) => {
    await lookUp(page, NUMBERS.atCounter);
    await expect(page.getByTestId("counter-name")).toBeVisible();
    await expect(banner(page)).toHaveCount(0);

    await hydrated(page.getByTestId("note-attention-switch"));
    await page.getByTestId("note-attention-switch").check();

    await expect(banner(page)).toContainText(words.heading);
    await expect(page.getByTestId("counter-notes")).toHaveText(
      de.distribution.counter.details.noNotes,
    );
    await expect(page.getByTestId(`note-attention-mark-${NUMBERS.atCounter}`)).toBeVisible();

    await page.goto(`/kunden/${ids.atCounter}`);
    await expect(
      page.getByRole("checkbox", { name: de.customers.record.noteAttention }),
    ).toBeChecked();
  });

  test("serving with the banner up records as ever, and the banner stands at the next lookup", async ({
    page,
  }) => {
    await lookUp(page, NUMBERS.atCounter);
    await expect(banner(page)).toBeVisible();

    await page.getByTestId("serve-button").click();
    await expect(page).toHaveURL(/\/ausgabe\?erfasst=\d+$/);
    await expect(page.getByTestId("serve-recorded-confirmation")).toBeVisible();

    await lookUp(page, NUMBERS.atCounter);
    await expect(page.getByTestId("counter-verdict")).toHaveAttribute(
      "data-verdict",
      "ALREADY_SERVED",
    );
    await expect(banner(page)).toBeVisible();
  });

  test("a blocked household shows the banner beside „Gesperrt“", async ({ page }) => {
    await lookUp(page, NUMBERS.blocked);

    await expect(page.getByTestId("counter-verdict")).toHaveAttribute("data-verdict", "BLOCKED");
    await expect(banner(page)).toBeVisible();
  });

  test("an archived household shows neither banner nor switch, whatever it was left with", async ({
    page,
  }) => {
    await lookUp(page, NUMBERS.archived);
    await expect(page.getByTestId("counter-verdict")).toHaveAttribute("data-verdict", "ARCHIVED");
    await expect(banner(page)).toHaveCount(0);
    await expect(page.getByTestId("note-attention-switch")).toHaveCount(0);

    await page.goto(`/kunden/${ids.archived}`);
    await expect(page.getByTestId("notes-text")).toBeVisible();
    await expect(page.getByTestId("note-attention-switch")).toHaveCount(0);
  });

  test("with no session running, „Kunden verwalten“ marks active and blocked households, never an archived one", async ({
    page,
    browser,
    baseURL,
  }) => {
    await endSessionInHook({ browser, baseURL });

    await page.goto("/kunden");
    await page.getByTestId("archived-toggle").check();
    await page.getByRole("button", { name: de.customerList.filters.submit, exact: true }).click();
    await expect(page).toHaveURL(/archiv=1/);

    await expect(mark(listed(page, NUMBERS.atCounter))).toBeVisible();
    await expect(mark(listed(page, NUMBERS.blocked))).toBeVisible();
    await expect(listed(page, NUMBERS.blocked).getByTestId("customer-row-status")).toHaveText(
      de.customers.status.BLOCKED,
    );
    await expect(listed(page, NUMBERS.archived)).toBeVisible();
    await expect(mark(listed(page, NUMBERS.archived))).toHaveCount(0);
    // A note alone is no mark: this one has been switched off again.
    await expect(listed(page, NUMBERS.inRecord)).toBeVisible();
    await expect(mark(listed(page, NUMBERS.inRecord))).toHaveCount(0);
  });

  test("the record's note is framed and unframed with the switch, and the list follows", async ({
    page,
  }) => {
    await page.goto("/kunden");
    await listed(page, NUMBERS.inRecord).getByTestId("customer-row-link").click();
    const section = page.getByTestId("notes-section");
    const recordSwitch = page.getByTestId("note-attention-switch");
    await expect(section).toBeVisible();
    await expect(mark(section)).toHaveCount(0);
    const plain = await edgeColour(section);

    await hydrated(recordSwitch);
    await recordSwitch.check();
    await expect(mark(section)).toBeVisible();
    // The frame is the glyph's own colour, whatever shade that is.
    const framed = await edgeColour(section);
    expect(framed).toBe(await edgeColour(mark(section)));
    expect(framed).not.toBe(plain);
    // This section and no other.
    await expect(mark(page.locator("main"))).toHaveCount(1);
    const edges = await page
      .locator('main [data-slot="card"]')
      .evaluateAll((cards) => cards.map((card) => getComputedStyle(card).borderTopColor));
    expect(edges.filter((edge) => edge === framed)).toHaveLength(1);
    await expect(
      section.getByRole("heading", { name: de.customers.record.notesHeading, exact: true }),
    ).toBeVisible();

    await page.getByTestId("nav-customers").click();
    await expect(mark(listed(page, NUMBERS.inRecord))).toBeVisible();

    await listed(page, NUMBERS.inRecord).getByTestId("customer-row-link").click();
    await hydrated(recordSwitch);
    await recordSwitch.uncheck();
    await expect(mark(section)).toHaveCount(0);
    expect(await edgeColour(section)).toBe(plain);

    await page.getByTestId("nav-customers").click();
    await expect(listed(page, NUMBERS.inRecord)).toBeVisible();
    await expect(mark(listed(page, NUMBERS.inRecord))).toHaveCount(0);
  });

  test("a blocked household's note is framed, an archived one's is not", async ({ page }) => {
    await page.goto(`/kunden/${ids.blocked}`);
    const section = page.getByTestId("notes-section");
    await expect(mark(section)).toBeVisible();
    const framed = await edgeColour(section);

    await page.goto(`/kunden/${ids.archived}`);
    await expect(section).toBeVisible();
    await expect(mark(section)).toHaveCount(0);
    expect(await edgeColour(section)).not.toBe(framed);
  });
});
