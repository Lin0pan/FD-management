# FD-Management

Software supporting the daily operations of the Delbrücker Füllhorn food bank, including customer
administration, eligibility checks, and food distribution tracking.

This file is the **engineering standard** for the project. It is loaded automatically by every Claude
Code session in this repository, so it is the one place these rules are stated. `CONTRIBUTING.md`
covers human onboarding (setup, commands, why each gate exists); `openspec/config.yaml` holds only
what shapes an OpenSpec change's artifacts (ADR-027).

## Orientation

| Question                                         | Document                                        |
| ------------------------------------------------ | ----------------------------------------------- |
| Why is the architecture the way it is?           | `docs/architecture/` — arc42 chapters + ADRs    |
| How is the code organised, and what lives where? | `docs/architecture/05-building-block-view.md`   |
| What must the software do?                       | `openspec/specs/` — one spec per capability     |
| What is the domain?                              | `docs/archiv/domain_analysis.md`                |
| How is the dev setup and pipeline built?         | `docs/architecture/07-deployment-view.md`       |
| What am I building next, story by story?         | `openspec/changes/` — one change per story      |
| How do I style a screen?                         | `docs/guideline/ui_styling_guide.md`            |
| What goes wrong quietly in this directory?       | the `CLAUDE.md` beside the code — one per layer |
| What does DF themselves get handed?              | `docs/handout/` (German, printable)             |

`docs/architecture/` is the architecture record: a change that makes a chapter wrong updates that
chapter in the same PR, and a hard-to-reverse choice gets an ADR. **That work is driven with the
`arc42` skill**, which carries the chapter conventions and the rule that matters most — a gap is
left as a marked `> **TODO:**` rather than filled with a plausible guess, and a contradiction
between code and chapter is surfaced, not silently resolved. A single ADR is delegated to
`record-adr`. CI runs `arc42.py check`, so the mechanical drift is caught for you: an ADR missing
from the chapter 9 log, a status that disagrees between the ADR and its index row, a dead link. What
no check can see is a chapter that has quietly stopped being true.

`docs/archiv/` holds the early material the build has overtaken — `domain_analysis.md` is still the
best statement of DF's process, `user_stories_mvp.md` is an early MVP scope and **not current**.
Read them as background, do not extend them, and treat `openspec/specs/` as the record of what is
required. **The baseline is pending:** until it lands, the specs are empty and the record is the PRDs
in `tasks/` together with the code. `tasks/` is frozen as of US-48 — cite it, never edit it.

## What this project optimises for

Test-driven development, high coverage on the pure layers, and maintainability over five-plus years —
possibly by a different developer. It is a small application (~240 customers, ~4 users, one
distribution a week) that will be extended but will never grow vast. **Volume is irrelevant;
legibility is the constraint.** Prefer boring, stable, replaceable pieces over clever ones.

## Architecture rules (non-negotiable)

Dependencies point inwards only: `app → application → domain`.

- `domain/` is pure: it imports **nothing** from Next.js, React or Prisma, does zero I/O, and never
  reads the wall clock.
- `application/` orchestrates; it reaches persistence and time only through the interfaces in
  `ports.ts`.
- `app/` is thin: validate with Zod → call one use case → render. Business logic here is a bug.
- `infrastructure/` is the only layer that touches Prisma, the filesystem or the clock.

**These four rules are enforced by ESLint**, not by review — see `fd/domain-boundary` and
`fd/application-boundary` in `eslint.config.mjs`, proved by `src/architecture.test.ts`. A violation
fails `npm run lint` and therefore CI. If a rule ever blocks legitimate work, change the config
deliberately and say why in the commit; do not add an inline disable.

## Coding style

- TypeScript **strict**; no `any`, no non-null `!` — narrow or fail loudly.
- **Time is injected.** Take a `Clock`; the only wall-clock read in the codebase is
  `src/infrastructure/clock.ts`. (A zero-argument `new Date()` is a lint error in domain and
  application; `new Date(someValue)` is fine — it transforms a value that was passed in.)
- **Derive, don't store** anything computable — grown-up/children counts, the price, card
  validity, a household's **group** (US-31: even is BLUE, odd is RED, `groupOf(customerNumber)`).
  Two sources of truth is the Excel failure we are replacing. There are exactly four exceptions,
  each with an argument of its own kind:
  - `Card.grownUpsAtIssue` / `childrenAtIssue` — a snapshot of what was _printed_ on a physical card,
    so a birthday that overtook the counts (US-13) or a household that changed size can be spotted.
    Never read as the household's counts — those are `composition(members, today)` — and never
    updated: a reissue is how a change is recorded. A `groupAtIssue` stood here until US-31 and does
    not any more: a card's group is the parity of the slot it was printed under, which the row
    already carries.
    Beside these snapshots, `Card.printedAt` is no exception at all: a recorded **event**, DF's
    statement that the card is on paper, and the one card column written after the insert (ADR-022).
  - `Customer.firstNameFolded` / `lastNameFolded` — a **search key**, not a fact (US-11). SQLite can
    fold neither umlauts nor Unicode case in a `WHERE` clause, so `foldName`'s output is stored and
    indexed. Never displayed and never read as the name; written from the names in the same
    statement, so a write that changes a name must rewrite them with it.
  - `Card.customerNumber` — a **key** in the same sense `firstNameFolded` is one (US-25), **and** a
    snapshot in the same sense the two `AtIssue` fields are (US-30, ADR-016). The
    `@@unique([customerNumber, index])` that makes a card number unique for good needs the slot on
    the card row itself, and `MAX(index) WHERE customerNumber = ?` is the question the counting rule
    asks. Since a household may be moved to another number, this column is also the slot the card was
    **printed under**, and it _is_ read as the card's number — off the card's own slot, never off the
    holder's current one, or a household that moved would find its old cards re-labelled under a slot
    they were never printed on. Those cards left behind are exactly what stops the vacated slot
    printing a number twice. Written by the adapter off the customer row in the same transaction as
    the insert and never updated afterwards: what the _household_ holds today is
    `Customer.customerNumber`, which is a different question.
  - `HandoutReceipt`'s nine columns — a **snapshot of who stood at the counter**, in the sense the
    two `AtIssue` fields are one (US-35, ADR-021). A past distribution session must show the
    households as they stood then, and the name and the counts cannot be reconstructed at all
    afterwards: editing a household overwrites the names and replaces the member rows. Taken at the
    instant the session is **ended** — while it runs, including a reopened one, every correction
    still reaches the record — and never updated: a reopening **deletes** the rows and the next
    ending writes them afresh. Never read as the household's current name, number or counts, and the
    group and the card number on a receipt stay derived from the two numbers it captured, so the
    snapshot cannot disagree with itself either. `priceCents` and `paidCents` are not copied here:
    both are already on the hand-out.

  Any further "just store it" needs an argument of that kind. The **customer balance was asked for
  and refused** — it is `Σ (paidCents − priceCents)` over a household's hand-outs, derived at every
  read (US-29, ADR-015). A stored balance beside the records that produce it is two answers to one
  question, and a corrected or removed hand-out would leave them disagreeing silently. The **group**
  is the third time this has been refused (US-31, ADR-017), after the balance and beside the counts,
  and the only one that took stored columns away again: `Customer.group` and `Card.groupAtIssue` are
  gone, so „a household on 37 in group BLUE" is a pair the system cannot express rather than one a
  rule has to catch. The cost is that a group can be full while the register is not — free slots
  are counted **per group** wherever capacity is shown.

- **Money is integer cents**, never a float. Format via `src/domain/money.ts`.
- **Policy values are data, not constants** — the prices per head, the cap and the quota `N` live
  in settings, editable in the UI. A saved change is in force immediately; superseded versions are
  kept as read-only history.
- Throw **typed domain errors** from `errors.ts`; no bare `throw new Error("…")`.
- **Identifiers English, UI strings German**, and only in `src/i18n/de.ts` — no German literals in
  components.
- **Don't explain the screen on the screen.** DF know what the software does and are handed
  `docs/handout/`; a hint restating what is already visible is clutter that they have now asked to
  have removed five times. Before writing a hint, intro or card description, ask what it says that
  the screen does not already show — a side effect, a one-way door, a closing window, the meaning of
  an _empty_ field, an example for a free-text box. If the answer is "nothing", don't write it.
  `docs/guideline/ui_styling_guide.md` §8 has the test and the surviving examples.
- **Don't explain the code in the code.** A comment earns its place by saying something the code
  cannot: why this and not the obvious alternative, a trap that looks like a bug, an invariant a
  reader could break from elsewhere, a deliberate refusal. Aim at **one to three lines**; a block
  that runs longer is usually an ADR trying to be born. **Where the argument is already recorded,
  cite it and stop** — `(ADR-017, US-31)`, `ui_styling_guide.md` §7 — because an argument told twice
  is two sources of truth, the fault this project exists to remove. Never narrate the project's
  history: what a value used to be and why it changed is the commit's job and the ADR's, and a
  comment arguing with a past design ages into a description of code nobody can find. Keep `@throws`
  lists — they are the caller's contract. A port and its adapter are documented once, on the port.
- **An icon is a second channel, never the only one.** `lucide-react` is the icon set and a second
  one is an ADR, not a preference. A glyph repeats what the label says (`aria-hidden`) or replaces it
  and keeps it as `aria-label` off the same `de.ts` key — never a text character, which would land in
  the accessible name. One glyph means one thing application-wide, registered in
  `docs/guideline/ui_styling_guide.md` §12 along with the places an icon is deliberately refused.
- `Customer.id` is identity and the target of every foreign key. The `1..N` customer number is a
  reusable **slot**, not an identity — a household can be moved off it (ADR-008, US-30).
- Prefer pure functions and value objects (`CardNumber`) over primitives passed around.
- `list[0]` types as present — there is no `noUncheckedIndexedAccess` — so reach for `list.at(0)`
  and let `??` state the fallback a value really has.
- Formatting and import order are Prettier's and ESLint's job — never argue about them in review.

## Testing

| Layer             | Approach                                                                     |
| ----------------- | ---------------------------------------------------------------------------- |
| `domain/`         | Strict TDD, red → green → refactor. Write the invariant-breaking test first. |
| `application/`    | TDD against hand-written fakes. Prefer fakes over mocking libraries.         |
| `infrastructure/` | Test-after, thin integration tests against a throwaway SQLite file.          |
| `app/`            | Cover via Playwright. Logic here is a smell — push it down.                  |

- One named test per business rule, named after the rule rather than the function:
  `turns grown-up on the 13th birthday, not the day before`.
- **Synthetic test data only** (Faker). Never real names, addresses or certificates in fixtures.
- Coverage on `domain/` and `application/` is gated at 100% in `vitest.config.ts`. That number is a
  _consequence_ of TDD on pure logic — don't chase it in UI or infrastructure, where it invites
  low-value tests.
- Time-dependent rules deserve named boundary tests against a fake clock: the day before, the day of
  and the day after, plus 29 February.
- **UI work is always driven with the `playwright-cli` skill** — building a screen and reviewing it, not
  only when asked to test one. The e2e suite proves the contracts still hold; `playwright-cli` is how you
  find out whether the screen is any good, because its accessibility snapshot shows what the markup
  _means_ and a screenshot does not. `docs/guideline/ui_styling_guide.md` §11 has the workflow.
- **A write that another panel displays is proved on that panel, without navigating.** Every e2e test
  opens with a `page.goto`, which reseeds every client component from the server — so a suite of
  per-form tests cannot see a panel that has stopped following the record, however many of them there
  are. Where a use case writes something a _second_ panel on the same page shows — a name correction
  reaching the household row is the one we have — the spec saves the first form and then asserts the
  second, in the same page load. It is the only way that coupling is ever checked.
- **Two engines, both gated.** DF run Safari, and a replacement machine would bring a Chromium-based
  browser, so the suite runs on both: `npm run test:e2e` and `npm run test:e2e:webkit`, each over
  registers of its own (`tests/e2e/registers.ts`, ADR-012). Never branch on `browserName` in `src/`
  — if the engines disagree, the markup is what is wrong. WebKit is **not** Safari, so UI work also
  needs one look in real Safari on a Mac; the macOS date picker is beyond what CI can see.
- **A test proving that something does not change passes on its first run, and that is the
  deliverable.** Run the new tests before implementing, so which ones are red is a fact.
- **A green `tsc` does not close a wide change.** A `toEqual` on a whole record fails only at run
  time when the type gains a field; `tsconfig` includes `tests/`, so a deleted `de.ts` key or a
  renamed Prisma column breaks the specs quoting it — delete them in one commit. Find the files with
  `npm run typecheck 2>&1 | grep -oE "^[^(]+\.tsx?" | sort -u`, never filtered on `^src/`, which hides
  `prisma/demo-seed.ts`; then run the unit suite and both engines.

## Database migrations

**Migration history is disposable until DF holds real data.** Pre-release, a schema change that
contradicts an earlier migration _replaces_ it: delete `prisma/migrations/`, regenerate with
`npx prisma migrate dev --name init`, then `npm run db:reset`. Do not stack a corrective migration
onto a schema no one has ever run — the history would describe a system that never existed, and the
next reader would take it for a decision DF once made.

**The moment DF enters their first real customer, this reverses.** Migrations become append-only:
never edited, never deleted, because from then on they run against data that cannot be regenerated.
That record — not a version tag or a deploy — is the boundary. A build DF clicks around in with
seeded data is still pre-release.

`npm run db:reset` deletes `data/fd.db`, re-applies the migrations and re-seeds. Reach for it after
any history rewrite: the schema and the database drift apart silently, and the first symptom is the
settings screen reporting that nothing is configured.

## Git

- **Small commits, one intent each.** A commit either refactors or changes behaviour — never both.
- **Conventional commit messages:** `feat(domain): derive household composition from birthdates`.
  Subject in imperative, ≤72 chars. Use the body for _why_, not _what_ — the diff says what.
- **Branch per unit of work**, rebase on `main`, squash-merge via PR. A story is the branch
  `feat/us-NN-<slug>` and the OpenSpec change `us-NN-<slug>`, archived in the same PR as its code.
  `main` is ruleset-protected — everything lands through a PR.
- **Green before push.** Hooks run lint + unit tests; don't `--no-verify`.
- Never commit `data/fd.db`, `.env`, or anything containing real customer data.

## Don'ts

- ❌ Don't put business rules in a server action, React component or Prisma query.
- ❌ Don't hard-code a price or threshold.
- ❌ Don't hard-delete customer data — archive (status change) and keep it queryable. **No relation
  in `schema.prisma` may carry `onDelete: Cascade`**, so the database refuses the delete rather than
  trusting that no one calls it; `src/infrastructure/prisma/schema.test.ts` fails if one reappears.
  A **nullable** relation must say `onDelete: Restrict` out loud: Prisma's default for an optional
  relation is `SetNull`, which the schema test cannot see, so it also greps the generated migration
  SQL. An integration test that clears the register therefore deletes children first — use
  `clearRegister` from `src/infrastructure/prisma/test-support.ts`. There are exactly four
  deliberate exceptions. A household's member rows: editing a household **replaces** the set
  (`updateHousehold`, and `updateDetails` with it — the customer is one of those rows, so their own
  name lives there too), because no history of past compositions is kept (US-16, FR-2) and what a
  household was survives on the card that printed its counts and on the receipt of every afternoon
  it was served at (US-35, ADR-021). And a `CertificateType` row, deleted when DF take a word off
  the list, on an argument of its own (US-33, ADR-019). And a `HandoutReceipt`, deleted when its
  session is **reopened**: the row is not history but the freeze itself, re-taken whole by the next
  ending — and a receipt left standing would make the database refuse the hand-out removal a
  reopening exists to allow. And a `CampaignReminderTick`, deleted when its household is unticked
  and, every tick at once, when DF switch the reminder off: a tick is a note to self, not customer
  data, and nothing points at it (US-40, ADR-023). Nothing else in the schema may be deleted.
- ❌ Don't skip the audit entry on a state change (archive, block, number change, card reissue,
  policy edit, a change to the Nachweis-Arten, ending or reopening a distribution session, ticking a
  card off as printed or taking that back, switching a campaign reminder on, renaming it or
  switching it off, taking a backup, staging a restore, a restore swapped in, discarding a waiting
  restore). With no login, the log is the only accountability the system has — and it records
  _what, when and why_, never _who_. The _why_ is required where it is the record (archive, block,
  a reopening) and optional where the changed fields already say it (a policy edit). There are
  three deliberate gaps: starting a session writes nothing and a discarded one writes nothing
  either (ADR-020), ticking a household off a campaign reminder or taking the tick back writes
  nothing (ADR-024), and checking a backup or cancelling a check writes nothing (ADR-026).
- ❌ Don't add a dependency to avoid ~50 lines of code, and don't reach for a heavier pattern
  (events, CQRS, aggregates) than the problem needs.
- ❌ Don't bump the Next.js major casually — it is pinned on purpose.

## Done means

Tests written first for domain and application work, CI green, the architecture boundary intact,
German strings in the dictionary, an audit entry wherever state changed, documentation updated if a
decision changed, and the OpenSpec change archived into the specs in the same PR.
