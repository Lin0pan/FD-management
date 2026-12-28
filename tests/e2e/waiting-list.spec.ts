import { resolve } from "node:path";
import { faker } from "@faker-js/faker";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { de } from "@/i18n/de";
import { clearRegister } from "@/infrastructure/prisma/test-support";
import { ISOLATED } from "./registers";
import { fillSticky } from "./day";
import {
  expectCertificateTypeBlank,
  fillPersonalData as fillPersonalDataOn,
  type Person,
} from "./registration-form";

/**
 * The waiting list from a full register to a promoted applicant (`tasks/prd-us-12-waiting-list.md`
 * §US-12.5).
 *
 * Every part of the chain is proved on its own. What none of them can see is the sentence DF cares
 * about — *the register filled up, an applicant was written down instead of turned away, and when a
 * slot came back it went to whoever had waited longest* — which is four screens and three features
 * agreeing with one another.
 *
 * It runs in the **`isolated` project** with its own empty database, because it makes the register
 * *full* and the quota is a single global number. Owning an empty register is also what lets the
 * quota be a plain 2 rather than an arithmetic expression.
 */

// A fixed seed so a failure is reproducible; only names and addresses come from Faker. The dates
// stay literals, because eligibility and the household split are decided by dates.
faker.seed(20260727);

/** The register this spec works in: two slots, and no more. */
const QUOTA = 2;

/** Born well before 13 years ago: a grown-up whichever day this spec is run. */
const GROWN_UP_BIRTH_DATE = "1979-11-23";
/** Comfortably in the future, so nobody here is refused for a lapsed certificate. */
const CERTIFICATE_VALID_UNTIL = "2028-05-31";
const CERTIFICATE_TYPE = "Jobcenter-Bescheid";

/** Why the household that frees the slot is archived — an archive's only record. */
const ARCHIVE_REASON = "Umgezogen, telefonisch abgemeldet.";

/** Why the second applicant comes off the list at the end — kept on the row, never deleted. */
const REMOVAL_REASON = "Zurückgezogen, hat andere Unterstützung gefunden.";

/**
 * The database the isolated server is running against — the same file, opened a second time.
 *
 * `playwright.config.ts` sets `DATABASE_URL` for the *server*; this process never had one, so the
 * path is taken from `registers.ts` — the one place that knows which engine this run drives, and
 * therefore which register is behind it. It is resolved to an absolute path because a relative
 * SQLite url resolves against the schema directory, not the working directory.
 */
const prisma = new PrismaClient({ datasourceUrl: `file:${resolve(ISOLATED.database)}` });

/**
 * The customers who hold a number right now — the same rows the quota is checked against.
 *
 * `{ status: { not: "ARCHIVED" } }` is `ON_REGISTER` in the Prisma adapter, spelled out here rather
 * than imported: this spec asks the database the question the screens ask, and an import would make
 * the two agree by construction instead of by fact.
 */
function countOnRegister(): Promise<number> {
  return prisma.customer.count({ where: { status: { not: "ARCHIVED" } } });
}

/** A household as the form left it: the number on their card and the id their record lives at. */
interface Household {
  readonly id: number;
  readonly customerNumber: string;
}

/**
 * An applicant as they were typed into the waiting-list form.
 *
 * The same two fields the intake takes, and deliberately the same type: the waiting-list form asks
 * for the personal half of a registration, which is why both are filled by one helper.
 */
type Applicant = Person;

function applicant(): Applicant {
  return { firstName: faker.person.firstName(), lastName: faker.person.lastName() };
}

function fullName(person: Applicant): string {
  return `${person.lastName}, ${person.firstName}`;
}

/** What this spec's applicants are eligible on — passed to the shared filler on every call. */
const ELIGIBILITY = {
  birthDate: GROWN_UP_BIRTH_DATE,
  certificateType: CERTIFICATE_TYPE,
  certificateValidUntil: CERTIFICATE_VALID_UNTIL,
} as const;

/**
 * Fill the personal half of a registration or an application — the two forms ask for it alike.
 *
 * This used to be a copy of the intake filler, and a copy that had been left behind: every field on
 * the form is controlled, `registration.spec.ts` was moved onto `fillSticky` when the hydration
 * window was diagnosed, and this one — private to this file, so nothing pointed at it — went on
 * calling a bare `fill()`. Now there is one filler and no second place to forget.
 */
async function fillPersonalData(page: Page, person: Applicant): Promise<void> {
  await fillPersonalDataOn(page, person, ELIGIBILITY);
}

/**
 * Register a one-person household through the real form and return what it was given.
 *
 * The number is read off the proposal rather than named: on a serial run it is the number the save
 * assigns, and reading it is how the spec stays true if the allocator is ever asked a new question.
 */
async function register(page: Page): Promise<Household> {
  await page.goto("/kunden/neu");
  const customerNumber = await page.getByTestId("customer-number-select").inputValue();

  await fillPersonalData(page, applicant());
  // The applicant mirrors into the first household row, so a one-person household is already there.
  await expect(page.getByTestId("household-row")).toHaveCount(1);

  await page.getByRole("button", { name: de.customers.new.submit, exact: true }).click();
  await page.waitForURL(/\/kunden\/\d+(\?|$)/);

  const id = Number(new URL(page.url()).pathname.split("/").at(-1));
  expect(Number.isInteger(id)).toBe(true);
  // The card names the slot, and the index is deliberately not pinned here: it counts the slot's
  // whole run rather than this household's, so a registration onto a released number is not `k1`
  // (US-25). The promotion below asserts the index, because it knows the run.
  await expect(page.getByTestId("card-number")).toHaveText(new RegExp(`^${customerNumber}k\\d+$`));

  return { id, customerNumber };
}

/**
 * Put one applicant on the waiting list through the real form.
 *
 * The confirmation is waited for rather than the row appearing, because the form clears itself by
 * remounting on the saved count: typing the next applicant before the remount would fill fields that
 * are about to be thrown away with it.
 */
async function addToWaitingList(page: Page, person: Applicant): Promise<void> {
  await page.goto("/warteliste");
  // A fresh form starts out in Delbrück (US-44.2) — before any typing, and again after the save below.
  await expect(page.locator("#zip")).toHaveValue("33129");
  await expect(page.locator("#city")).toHaveValue("Delbrück");
  await fillPersonalData(page, person);
  await page.getByTestId("waiting-list-add-submit").click();
  await expect(page.getByTestId("waiting-list-add-saved")).toHaveText(
    de.waitingList.add.saved(fullName(person)),
  );

  // Asserted on the way past rather than in a test of its own, a test needing an applicant this spec
  // would then have to count. *A save clears everything, a refusal keeps everything* (§7): the fields
  // are React state under the `savedCount` key, so the remount empties them — and state moved *above*
  // the key would leave the saved applicant in the boxes, which is what this catches.
  await expect(page.locator("#firstName")).toHaveValue("");
  await expect(page.locator("#zip")).toHaveValue("33129");
  await expect(page.locator("#city")).toHaveValue("Delbrück");
  await expectCertificateTypeBlank(page);
  await expect(page.locator("#certificateValidUntil")).toHaveValue("");
}

test.describe.configure({ mode: "serial" });

test.describe("Warteliste", () => {
  /** The two households that fill the register. The first is the one archived below. */
  let filler: Household;
  /** The applicant who joined first, and therefore the one the freed slot belongs to. */
  const first = applicant();
  /** The applicant behind them, who must still be waiting — and now at the head — at the end. */
  const second = applicant();

  /**
   * Start from an empty register on **every attempt**, not only the first.
   *
   * The database is deleted and re-seeded in `webServer.command` (`playwright.config.ts`), which
   * runs once per *run*. `retries` is 2 on CI and this block is `mode: "serial"`, so a retry replays
   * it from the first test against the register the previous attempt already filled — and the first
   * test's whole subject is a register with **nothing left to give**. Two slots are already taken,
   * so „Aufnehmen" is correctly `disabled={pending || full}` and the retry times out after 30
   * seconds on a screen that is telling the truth. Both retries then fail that way and the failure
   * that actually broke the run is buried three tests down.
   *
   * `clearRegister` empties everything, which no spec on the *shared* register may do (see
   * `releaseNumbers` in `seeding.ts`). This one owns its register outright — its own server, its own
   * database — which is the whole reason it is the isolated project, and emptying it is exactly what
   * that ownership is for. The quota needs no undoing: the first test sets it through the screen.
   */
  test.beforeAll(async () => {
    await prisma.waitingListEntry.deleteMany();
    await clearRegister(prisma);
    // This register never sees `/einstellungen` (US-33), so without this the control would fall onto
    // "Sonstiges" for every fill below — configuring the one type this spec fills lets it exercise the
    // same selected-option path the shared register's specs do.
    await prisma.certificateType.upsert({
      where: { label: CERTIFICATE_TYPE },
      update: {},
      create: { label: CERTIFICATE_TYPE },
    });
  });

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("a third registration into a full register is offered the waiting list", async ({
    page,
  }) => {
    // DF's quota is a settings value like any other, so it is lowered on the screen staff would use
    // rather than in the seed — which is also the only way the number in force is proved to reach
    // the registration form at all.
    await page.goto("/einstellungen");
    await page.locator("#quotaN").fill(String(QUOTA));
    await page.getByRole("button", { name: de.settings.save, exact: true }).click();
    await expect(page.getByTestId("settings-saved")).toHaveText(de.settings.saved);

    // Both slots, filled through the ordinary registration form.
    filler = await register(page);
    const other = await register(page);
    expect([filler.customerNumber, other.customerNumber]).toEqual(["1", "2"]);
    expect(await countOnRegister()).toBe(QUOTA);

    // The third applicant meets a register with nothing left to give: the number dropdown has
    // nothing to offer and is disabled, the limit is named, and the way onto the waiting list is
    // offered right there. It is a link and not a redirect on purpose — the form stays on screen,
    // because the quota may be what should change.
    await page.goto("/kunden/neu");
    await expect(page.getByTestId("customer-number-select")).toBeDisabled();
    await expect(page.getByTestId("customer-number-select").locator("option")).toHaveCount(0);
    await expect(page.getByTestId("registration-error")).toContainText(
      de.customers.errors.noFreeCustomerNumber(QUOTA),
    );

    await page.getByTestId("registration-waiting-list-link").click();
    await page.waitForURL("**/warteliste");
    await expect(
      page.getByRole("heading", { name: de.waitingList.heading, exact: true }),
    ).toBeVisible();
  });

  test("two applicants join the list and stand in the order they arrived", async ({ page }) => {
    await addToWaitingList(page, first);
    await addToWaitingList(page, second);

    const rows = page.getByTestId("waiting-list-row");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0).getByTestId("waiting-list-applicant")).toHaveText(fullName(first));
    await expect(rows.nth(1).getByTestId("waiting-list-applicant")).toHaveText(fullName(second));
    await expect(rows.nth(0).getByTestId("waiting-list-position")).toHaveText(
      `${de.waitingList.position} 1`,
    );
    await expect(rows.nth(0).getByTestId("waiting-list-days")).toHaveText(
      de.waitingList.waitedValue(0),
    );

    // Nothing is free, so nothing is offered: the banner exists to point at a slot, and one that
    // appeared without a slot behind it would send staff to fetch somebody who cannot be registered.
    await expect(page.getByTestId("waiting-list-free-slot")).toHaveCount(0);

    // The hub states the queue's length either way (US-18.1) — a queue that cannot be served yet is
    // still a queue — and marks it as *not* servable. This is the only spec that can make that
    // assertion: the register has to be full for the badge to be neutral while somebody waits, and
    // filling it is what the isolated project is for.
    await page.goto("/kunden");
    const badge = page.getByTestId("waiting-list-badge");
    await expect(badge).toHaveText(de.customerList.actions.waitingListBadge(2, false));
    await expect(badge).toHaveAttribute("data-free-slot", "false");
  });

  /**
   * A refused application names the fields and keeps every one of the ten.
   *
   * This form was the worst case of both halves the registration screen had already fixed. It holds
   * **two** day fields and the shared `calendarDay` names neither, so „Datum fehlt.“ by the button
   * was the answer to whichever came first in the schema — and only ever to one of them. Worse, its
   * eight text inputs were `defaultValue`s under a remount key that changes only on a *save*, so
   * React's post-action reset emptied them on every refusal: a mistyped day cost a retyped address,
   * a certificate type and a contact note.
   *
   * Both halves are facts about a browser. Whether the action named two fields is a value a unit
   * test could read; whether the eight boxes still hold what was typed after React has reset the
   * form is not.
   *
   * It runs before the archive, so the register is still full and nothing here can be saved by
   * accident — a refusal writes nothing, and the correction at the end is deliberately not made.
   */
  test("a refused application marks every field it names and keeps all ten", async ({ page }) => {
    await page.goto("/warteliste");

    const person = applicant();
    await fillPersonalData(page, person);
    const note = "Ruft dienstags an, kein Anrufbeantworter.";
    await page.locator("#contactNote").fill(note);

    // Two days wrong for two different reasons, in two different halves of the form.
    await page.locator("#birthDate").fill("");
    await fillSticky(page.locator("#certificateValidUntil"), "99.99.9999");

    // Read back rather than asserted non-empty: PLZ and Ort start out filled (US-44.2), so only the
    // typed values can tell a kept field from one reset to its default.
    const ADDRESS = ["street", "houseNumber", "zip", "city"];
    const typed = await Promise.all(ADDRESS.map((name) => page.locator(`#${name}`).inputValue()));

    await page.getByTestId("waiting-list-add-submit").click();

    // Both named, rather than the first of them. One round trip per day field is how an intake with
    // an applicant standing at the counter takes three submissions.
    await expect(page.getByTestId("waiting-list-add-error")).toHaveText(
      de.forms.severalFieldProblems([
        de.customers.fields.birthDate,
        de.customers.fields.certificateValidUntil,
      ]),
    );
    await expect(page.getByTestId("waiting-list-field-error")).toHaveText([
      de.customers.errors.dateMissing,
      de.customers.errors.notADate,
    ]);
    await expect(page.locator("#birthDate")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#certificateValidUntil")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#firstName")).not.toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#birthDate")).toBeFocused();

    // And the eight that were not refused are still exactly as they were typed. This is the half
    // that used to be lost outright.
    await expect(page.locator("#firstName")).toHaveValue(person.firstName);
    await expect(page.locator("#lastName")).toHaveValue(person.lastName);
    await expect(page.locator("#certificateType")).toHaveValue(CERTIFICATE_TYPE);
    await expect(page.locator("#contactNote")).toHaveValue(note);
    for (const [at, name] of ADDRESS.entries()) {
      await expect(page.locator(`#${name}`)).toHaveValue(typed[at] ?? "");
    }

    // Nothing was written. The two applicants above are still the whole list.
    await expect(page.getByTestId("waiting-list-row")).toHaveCount(2);
  });

  test("archiving a household frees a number and the banner names the longest wait", async ({
    page,
  }) => {
    await page.goto(`/kunden/${filler.id}`);
    await page.getByTestId("archive-open").click();
    await page.getByTestId("archive-reason").fill(ARCHIVE_REASON);
    await page.getByTestId("archive-submit").click();
    await expect(page.getByTestId("customer-status")).toHaveText(de.customers.status.ARCHIVED);

    // The number the archived household gave up is free again, and it is offered to the applicant
    // who has waited longest — not to whoever walks in next.
    const names = de.waitingList.banner.names(fullName(first), Number(filler.customerNumber));

    await page.goto("/warteliste");
    await expect(page.getByTestId("waiting-list-free-slot-detail")).toHaveText(names);

    // And on the screen where that number is actually handed out (US-18.3): the staff member about
    // to take a walk-in on is told, before the first field is typed, that somebody has been waiting
    // for exactly this number. It states a fact and gates nothing — the proposal is on screen
    // beneath it, so a walk-in may still be registered. DF decide who is served, not the software.
    await page.goto("/kunden/neu");
    await expect(page.getByTestId("waiting-list-free-slot-detail")).toHaveText(names);
    await expect(page.getByTestId("customer-number-select")).toHaveValue(filler.customerNumber);

    // The hub carries no banner any more, in any state (FR-1): it named one applicant and one number
    // above the register staff came for, and that decision now stands where it is made. What is left
    // there is the count, marked servable in words as well as in colour (US-18.2).
    await page.goto("/kunden");
    await expect(page.getByTestId("waiting-list-free-slot")).toHaveCount(0);
    const badge = page.getByTestId("waiting-list-badge");
    await expect(badge).toHaveText(de.customerList.actions.waitingListBadge(2, true));
    await expect(badge).toHaveAttribute("data-free-slot", "true");
  });

  test("promoting the applicant hands them the freed number and takes them off the list", async ({
    page,
  }) => {
    await page.goto("/warteliste");
    await page.getByTestId("waiting-list-promote").click();

    // The form arrives filled in from the entry — nothing has to be retyped, and nothing is decided
    // here that the application already answered.
    await expect(page.getByTestId("promotion-intro")).toContainText(fullName(first));
    await expect(page.locator("#lastName")).toHaveValue(first.lastName);
    await expect(page.locator("#certificateType")).toHaveValue(CERTIFICATE_TYPE);
    // Their own address, not the Delbrück a blank form starts out with (US-44.1).
    const entry = await prisma.waitingListEntry.findFirstOrThrow({
      where: { firstName: first.firstName, lastName: first.lastName },
      select: { zip: true, city: true },
    });
    await expect(page.locator("#zip")).toHaveValue(entry.zip);
    await expect(page.locator("#city")).toHaveValue(entry.city);
    // The draft holds the applicant alone, so the promoted household is one grown-up and no children.
    await expect(page.getByTestId("household-row")).toHaveCount(1);
    await expect(page.getByTestId("grown-ups")).toHaveText("1");
    await expect(page.getByTestId("children")).toHaveText("0");
    await expect(page.getByTestId("member-age-0")).not.toHaveText("—");

    // The filler walked away holding `k1`, so the number's run is suggested to go on at `k2`
    // (US-25). A higher index may be chosen here as on a walk-in's form (US-55).
    await expect(page.locator("#cardIndex")).toHaveValue("2");
    await page.locator("#cardIndex").selectOption("4");

    await page.getByRole("button", { name: de.customers.new.submit, exact: true }).click();
    await page.waitForURL(/\/kunden\/\d+(\?|$)/);

    // They were given the number the archived household released, with the card index chosen.
    await expect(page.getByTestId("customer-number")).toHaveText(String(filler.customerNumber));
    await expect(page.getByTestId("card-number")).toHaveText(`${filler.customerNumber}k4`);
    await expect(page.getByRole("main")).toContainText(fullName(first));

    // A promotion is a registration, so it confirms like one: the same sentence the registration
    // screen's own path leaves on the record, from the same flag on the same redirect.
    await expect(page.getByTestId("registration-confirmation")).toHaveText(de.customers.new.saved);

    // Off the list, but not gone from it (FR-7): the row is stamped with the slot it went to, so the
    // order in which the queue was served stays reconstructable years later.
    expect(await prisma.waitingListEntry.count()).toBe(2);
    const promoted = await prisma.waitingListEntry.findFirstOrThrow({
      where: { firstName: first.firstName, lastName: first.lastName },
    });
    expect(promoted.removedOn).not.toBeNull();
    expect(promoted.removalReason).toBe(`customerNumber=${filler.customerNumber}`);
  });

  test("the applicant behind them is now at the head of the list", async ({ page }) => {
    await page.goto("/warteliste");

    const rows = page.getByTestId("waiting-list-row");
    await expect(rows).toHaveCount(1);
    await expect(rows.nth(0).getByTestId("waiting-list-position")).toHaveText(
      `${de.waitingList.position} 1`,
    );
    await expect(rows.nth(0).getByTestId("waiting-list-applicant")).toHaveText(fullName(second));

    // The register is full again, so they wait on — with the place they queued for, and no banner
    // promising a slot that does not exist.
    expect(await countOnRegister()).toBe(QUOTA);
    await expect(page.getByTestId("waiting-list-free-slot")).toHaveCount(0);
  });

  test("taking an applicant off the list says so, on the list they have left", async ({ page }) => {
    await page.goto("/warteliste");
    await expect(page.getByTestId("waiting-list-row")).toHaveCount(1);

    await page.getByTestId("waiting-list-remove-open").click();
    await expect(page.getByTestId("waiting-list-remove-confirm")).toHaveText(
      de.waitingList.remove.confirm(fullName(second)),
    );
    await page.getByTestId("waiting-list-remove-reason").fill(REMOVAL_REASON);
    await page.getByTestId("waiting-list-remove-submit").click();

    // The row and the control that removed it both go, so the answer cannot stand beside the button:
    // the removal redirects and the list itself states it. Until it did, the only evidence a removal
    // had happened was a row missing from a list nobody was looking at.
    await expect(page).toHaveURL(/\/warteliste\?entfernt=1$/);
    await expect(page.getByTestId("waiting-list-remove-saved")).toHaveText(
      de.waitingList.remove.saved,
    );
    await expect(page.getByTestId("waiting-list-row")).toHaveCount(0);

    // Kept, not deleted (FR-7): the row carries the reason it went, which is what keeps the order the
    // queue was served in reconstructable.
    const removed = await prisma.waitingListEntry.findFirstOrThrow({
      where: { firstName: second.firstName, lastName: second.lastName },
    });
    expect(removed.removedOn).not.toBeNull();
    expect(removed.removalReason).toBe(REMOVAL_REASON);
  });
});
