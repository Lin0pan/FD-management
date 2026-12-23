# `tests/e2e/` — traps no gate names

The rules are in the root `CLAUDE.md` („Testing") and `docs/guideline/ui_styling_guide.md` §11.
Which register a spec runs against, and why, is `registers.ts`.

## The shared register

- **One worker, files in alphabetical order, one database.** A spec sees only what files sorting
  before it wrote, and a rename moves it (`npx playwright test --list`). Never assert an absolute
  count of a shared thing: take a baseline and assert the difference.
- **Every spec owns its customer numbers, and parity is the group** — odd RED, even BLUE (US-31). A
  number pickable at `/kunden/neu` must sit below the quota of 240; everything else stays above it,
  clear of the low numbers the allocating specs take. Take a new band; never borrow one. Numbers in
  use: `grep -rhno "\b[23][0-9][0-9]\b" tests/e2e/*.spec.ts | cut -d: -f2 | sort -un`.
- **The intake offers one parity at a time**: check `#group-BLUE` after `hydrated()` before
  `selectOption`, and read the proposed number after the check.
- **A spec reading the session that ended last runs on the real clock** — settings specs cannot pin
  one, so their afternoons are stamped now and beat every pinned past.
- **A spec that does not set the policy may not state a price.** Read Betrag through `parseEuros`
  and assert against that. Changing a seeded value moves expectations: `grep -rn ',00 €' tests/e2e/`.
- **A household's `registeredOn` is its first card's `issuedAt`**: a card dated after a seeded
  session hides that session from the no-show count.

## Writing a spec

- **Fill a controlled field straight after `goto` with `fillSticky`** (`day.ts`), textareas included.
- **Reload between two saves on the settings screen** — `fill` and `selectOption` both lose to the
  revalidated render of the first.
- **`toHaveCount(0)` passes on a page that never rendered.** Pair it with one positive assertion
  from the same load.
- **A strict-mode clash on a duplicated button name is a screen defect** (styling guide §6, §9):
  rename the button, never reach for `.first()`.
- **A lost race is driven with a second real tab** (`page.context().newPage()`), not a hand-written
  row that skips the intake's own allocation.
- **Load-bearing ids** (styling guide §7) are counted with
  `grep -rhno '#[a-zA-Z][a-zA-Z0-9.]*' tests/e2e/<spec>.ts | cut -d: -f2 | sort -u` whenever a form
  gains or loses a field.

## When it goes red

- **Before touching a spec your change has no business in, run the suite on a clean `HEAD`.** A
  failure aborts the files behind it, so one flake hides the rest; repeat a green run after a fix.
- **Known flakes** that pass alone: the WebKit nav-bar click in `navigation.spec.ts`, and
  `customer-record.spec.ts`'s refused renewal in a full run.
