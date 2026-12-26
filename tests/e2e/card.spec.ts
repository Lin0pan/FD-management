import { expect, test } from "@playwright/test";
import { faker } from "@faker-js/faker";
import { de } from "@/i18n/de";
import { fillDay, hydrated } from "./day";
import { fillCertificateType } from "./registration-form";

/**
 * The card a registration issues, driven through the built app
 * (tasks/prd-us-02-issue-customer-card.md §US-02.5).
 *
 * The unit gates prove that `issueCard` counts on from the highest index the customer number has
 * ever carried and that `readCard` shows the counts the card was issued with. What they cannot see is
 * whether the number the form proposed, the card the registration transaction wrote and the card the
 * view renders are the same card — this spec follows that one household from the empty form to
 * `<number>k1` on screen.
 *
 * It shares `data/e2e.db` and therefore the customer-number sequence with the other specs, so it
 * asserts against the number the screen proposes and never against a literal id.
 */

// A fixed seed so a failure is reproducible; only names and addresses come from Faker. The
// birthdates stay literals, because the counts under test are derived from them.
faker.seed(20260723);

/** Born well before 13 years ago: grown-ups whichever day this spec is run. */
const FIRST_GROWN_UP_BIRTH_DATE = "1985-02-11";
const SECOND_GROWN_UP_BIRTH_DATE = "1987-09-30";
/** Born comfortably inside the last 13 years: a child until 2035. */
const CHILD_BIRTH_DATE = "2022-01-20";
const CERTIFICATE_VALID_UNTIL = "2027-06-30";
/** Born this year: a child whichever day this spec is run. */
const BABY_BIRTH_DATE = "2026-01-10";

// The second test edits the household the first one registered.
test.describe.configure({ mode: "serial" });
let recordUrl: string;

test("a registration on an untouched number issues card k1 and the card view shows it", async ({
  page,
}) => {
  const lastName = faker.person.lastName();
  const applicant = { firstName: faker.person.firstName(), lastName };
  const partner = { firstName: faker.person.firstName(), lastName };
  const child = { firstName: faker.person.firstName(), lastName };

  await page.goto("/kunden/neu");

  // The week is chosen first, because it decides the list beneath it: the numbers on offer are the
  // even ones, so the household this spec registers is BLUE by arithmetic rather than by a second
  // field (US-31). Waited for rather than clicked straight away — the radio is controlled, and a
  // click before React owns it moves the dot without moving the list.
  await hydrated(page.locator("#group-BLUE"));
  await page.locator("#group-BLUE").check();

  // The proposal is what the save will actually assign on this serial run, so the card number can
  // be predicted from it — that prediction is half of what this spec is for.
  const proposedNumber = await page.getByTestId("customer-number-select").inputValue();
  // Even, and that is the whole of what makes the card below BLUE.
  expect(Number(proposedNumber) % 2).toBe(0);

  await page.locator("#firstName").fill(applicant.firstName);
  await page.locator("#lastName").fill(applicant.lastName);
  await fillDay(page.locator("#birthDate"), FIRST_GROWN_UP_BIRTH_DATE);
  await page.locator("#street").fill(faker.location.street());
  await page.locator("#houseNumber").fill(faker.location.buildingNumber());
  await page.locator("#zip").fill(faker.location.zipCode("#####"));
  await page.locator("#city").fill(faker.location.city());
  await fillCertificateType(page, "Jobcenter-Bescheid");
  await fillDay(page.locator("#certificateValidUntil"), CERTIFICATE_VALID_UNTIL);

  // The applicant mirrors into the first household row; the other two are added by hand.
  await page.getByTestId("add-member").click();
  await page.locator("#memberFirstName-1").fill(partner.firstName);
  await page.locator("#memberLastName-1").fill(partner.lastName);
  await fillDay(page.locator("#memberBirthDate-1"), SECOND_GROWN_UP_BIRTH_DATE);

  await page.getByTestId("add-member").click();
  await page.locator("#memberFirstName-2").fill(child.firstName);
  await page.locator("#memberLastName-2").fill(child.lastName);
  await fillDay(page.locator("#memberBirthDate-2"), CHILD_BIRTH_DATE);

  await page.getByRole("button", { name: de.customers.new.submit, exact: true }).click();
  await page.waitForURL(/\/kunden\/\d+(\?|$)/);

  await page.getByTestId("card-view-link").click();
  await page.waitForURL(/\/kunden\/\d+\/karte$/);
  recordUrl = page.url().replace(/\/karte$/, "");

  // Index 1 because the form proposes the lowest *free* number, which on this run is a slot nobody
  // has ever held: a card index counts the slot's whole history, so a registration onto a number an
  // archived household released starts above their card rather than at 1 (US-25). That case is
  // `card-number.spec.ts`; what is asserted here is that an untouched slot still begins at 1.
  const cardNumber = await page.getByTestId("card-number").innerText();
  expect(cardNumber).toMatch(/^[0-9]+k1$/);
  expect(cardNumber).toBe(`${proposedNumber}k1`);

  await expect(page.getByTestId("card-name")).toHaveText(
    `${applicant.lastName}, ${applicant.firstName}`,
  );
  // The group the card is printed for is the parity of the number above it, never a field that was
  // filled in: the two cannot disagree, because only one of them was ever recorded (US-31).
  await expect(page.getByTestId("card-group")).toHaveText(de.customers.groups.BLUE);

  // Counted from the three birthdates when the card was issued — no count was ever typed in.
  await expect(page.getByTestId("grown-ups")).toHaveText("2");
  await expect(page.getByTestId("children")).toHaveText("1");
  await expect(page.getByTestId("price")).toHaveCount(0);
  await expect(page.getByTestId("card-changed")).toHaveCount(0);

  // A first card replaces nothing, and the view says so rather than showing an empty list.
  await expect(page.getByTestId("superseded-card")).toHaveCount(0);
  await expect(page.getByRole("main")).toContainText(de.customers.cardView.supersededNone);
});

test("a baby added after the card was issued leaves the card alone and is named below it", async ({
  page,
}) => {
  await page.goto(recordUrl);
  await page.getByTestId("add-member").click();
  await page.getByTestId("member-first-name-3").fill(faker.person.firstName());
  await page.getByTestId("member-last-name-3").fill(faker.person.lastName());
  await fillDay(page.getByTestId("member-birth-date-3"), BABY_BIRTH_DATE);
  await page.getByTestId("household-submit").click();
  await expect(page.getByTestId("household-saved")).toBeVisible();

  // The paper card still says what it said, so the view does too (US-50) — and says what changed.
  await page.goto(`${recordUrl}/karte`);
  await expect(page.getByTestId("grown-ups")).toHaveText("2");
  await expect(page.getByTestId("children")).toHaveText("1");
  await expect(page.getByTestId("card-changed")).toContainText(
    de.customers.cardView.changed(de.customers.derived.countsValue(2, 2)),
  );

  // Taken out again, so the household matches its card and leaves „Karten neu ausstellen" as found.
  await page.goto(recordUrl);
  await page.getByTestId("remove-member-3").click();
  await page.getByTestId("household-submit").click();
  await expect(page.getByTestId("household-saved")).toBeVisible();

  await page.goto(`${recordUrl}/karte`);
  await expect(page.getByTestId("grown-ups")).toHaveText("2");
  await expect(page.getByTestId("card-changed")).toHaveCount(0);
});
