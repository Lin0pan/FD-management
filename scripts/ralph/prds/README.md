# Per-PRD Ralph batches

One `prd.json` per PRD from [`tasks/`](../../../tasks/), numbered in **build order** (not by user-story
number). Each file is a complete, self-contained Ralph run: its own `branchName`, its own story IDs
starting at `US-001`, its own priorities `1..n`.

[`../prd.json`](../prd.json) is what Ralph actually reads; these files are the batches you copy over
it. It currently holds **batch 46**, the next one to run. `done/` holds the finished copy of each
batch that has run — the same file with every story's `passes` flipped to `true`.

## Workflow

```bash
cp scripts/ralph/prds/01-us-14-configure-business-rules.json scripts/ralph/prd.json
./scripts/ralph/ralph.sh --tool claude 8        # stories + a little slack

# review, then land it
gh pr create --fill && gh pr merge --squash --auto

# once merged, the next batch:
cp scripts/ralph/prds/02-us-01-register-customer.json scripts/ralph/prd.json
./scripts/ralph/ralph.sh --tool claude 10
```

**Archive the finished batch by hand, before you overwrite `prd.json`.** `ralph.sh` will do it for
you when it notices `branchName` differs from `.last-branch` — but it writes the archive folder under
the name of the batch that just _finished_ while copying in whatever `prd.json` holds at that moment,
which by then is the batch about to _start_ (`ralph.sh` lines 47–57). Left to itself it produces a
folder with the right `progress.txt` and the wrong `prd.json`. So do all five steps yourself, and
point `.last-branch` at the new batch so `ralph.sh` finds nothing to archive:

```bash
# 1. the only record of which stories actually passed
cp scripts/ralph/prd.json scripts/ralph/prds/done/21-us-22-drop-week-colour-lookup.json
# 2. the run's notes, under the finished batch's name, with its own prd.json
mkdir -p scripts/ralph/archive/2026-08-01-us-22-drop-week-colour-lookup
cp scripts/ralph/prd.json scripts/ralph/progress.txt \
   scripts/ralph/archive/2026-08-01-us-22-drop-week-colour-lookup/
# 3. reset progress.txt — see point 2 below about carrying the patterns block over
# 4. load the next batch
cp scripts/ralph/prds/22-us-21-step-through-group.json scripts/ralph/prd.json
# 5. so ralph.sh does not re-archive under the wrong name
echo "ralph/us-21-step-through-group" > scripts/ralph/.last-branch
```

`prd.json` has to be on `main` before the run starts — `scripts/ralph/CLAUDE.md` step 4 cuts the
branch from `main` — so this preparation lands through its own small PR, not on the run's branch.

## Four things to get right

**1. Merge before starting the next batch.** `scripts/ralph/CLAUDE.md` step 4 creates the branch
_from `main`_. If the previous PR is not merged, the new branch will not contain the previous batch's
work — US-01 would build against a schema that does not exist. This is the rule that will actually
bite; the rest are cheaper to recover from.

**2. `progress.txt` is reset on every archive**, including the `## Codebase Patterns` section that
Ralph accumulates. Across 16 batches that memory was wiped 16 times. **Carry the patterns block over
into the fresh `progress.txt`** when you reset it in step 3 above — it is the cheapest way to keep
the tooling gotchas (which server reads which database, why `pkill -f next-server` kills the shell)
from being rediscovered every batch. Drop or reword a bullet that only made sense inside the batch
that wrote it. The durable channel is still the CLAUDE.md files (step 8 of the agent instructions):
patterns about a layer belong in `src/domain/CLAUDE.md`, `src/application/CLAUDE.md` and friends, not
only in `progress.txt`.

**3. Two stories were rehomed** because they cross PRD boundaries and only worked while everything
was in one file:

- The **customer detail page shell** (`/kunden/[id]`) belongs to the US-16 PRD but is the first story
  of batch **09 (US-08)**, because block, reissue and archive all attach their actions to it. Batch 16
  extends that page rather than creating it.
- The **portions/price display** stories belong to the US-07 PRD but run at the end of batch
  **06 (US-04)**, because they render onto the counter screen. Batch 05 is therefore domain and
  application only.

**4. Sizing the iteration count.** Pass roughly `stories + 3`. A batch that runs out of iterations is
harmless — rerun it and Ralph picks up the first story still marked `passes: false`.

## Batches

| #   | File                                            | Stories | Branch                                        |
| --- | ----------------------------------------------- | ------- | --------------------------------------------- |
| 01  | `01-us-14-configure-business-rules.json`        | 5       | `ralph/us-14-configure-business-rules`        |
| 02  | `02-us-01-register-customer.json`               | 7       | `ralph/us-01-register-customer`               |
| 03  | `03-us-02-issue-customer-card.json`             | 5       | `ralph/us-02-issue-customer-card`             |
| 04  | `04-us-03-week-colour.json`                     | 5       | `ralph/us-03-week-colour`                     |
| 05  | `05-us-07-portions-and-price.json`              | 3       | `ralph/us-07-portions-and-price`              |
| 06  | `06-us-04-lookup-customer.json`                 | 7       | `ralph/us-04-lookup-customer`                 |
| 07  | `07-us-05-record-attendance.json`               | 5       | `ralph/us-05-record-attendance`               |
| 08  | `08-us-06-certificate-reminder.json`            | 5       | `ralph/us-06-certificate-reminder`            |
| 09  | `09-us-08-block-unblock-customer.json`          | 6       | `ralph/us-08-block-unblock-customer`          |
| 10  | `10-us-09-reissue-card-after-loss.json`         | 4       | `ralph/us-09-reissue-card-after-loss`         |
| 11  | `11-us-10-archive-customer.json`                | 5       | `ralph/us-10-archive-customer`                |
| 12  | `12-us-13-age-13-reclassification.json`         | 5       | `ralph/us-13-age-13-reclassification`         |
| 13  | `13-us-11-reuse-archived-record.json`           | 5       | `ralph/us-11-reuse-archived-record`           |
| 14  | `14-us-12-waiting-list.json`                    | 5       | `ralph/us-12-waiting-list`                    |
| 15  | `15-us-15-customer-list.json`                   | 4       | `ralph/us-15-customer-list`                   |
| 16  | `16-us-16-maintain-customer-record.json`        | 5       | `ralph/us-16-maintain-customer-record`        |
| 17  | `17-us-17-navigation-shell.json`                | 6       | `ralph/us-17-navigation-shell`                |
| 18  | `18-us-18-waiting-list-signals.json`            | 4       | `ralph/us-18-waiting-list-signals`            |
| 19  | `19-us-19-fold-archive-search.json`             | 3       | `ralph/us-19-fold-archive-search`             |
| 20  | `20-us-20-fold-group-choice.json`               | 3       | `ralph/us-20-fold-group-choice`               |
| 21  | `21-us-22-drop-week-colour-lookup.json`         | 4       | `ralph/us-22-drop-week-colour-lookup`         |
| 22  | `22-us-21-step-through-group.json`              | 4       | `ralph/us-21-step-through-group`              |
| 23  | `23-us-23-group-progress.json`                  | 5       | `ralph/us-23-group-progress`                  |
| 24  | `24-us-24-choose-customer-number.json`          | 5       | `ralph/us-24-choose-customer-number`          |
| 25  | `25-us-25-globally-unique-card-numbers.json`    | 7       | `ralph/us-25-globally-unique-card-numbers`    |
| 26  | `26-us-26-price-cap.json`                       | 7       | `ralph/us-26-price-cap`                       |
| 27  | `27-us-27-remove-portion-allowance.json`        | 6       | `ralph/us-27-remove-portion-allowance`        |
| 28  | `28-us-28-egg-allowance.json`                   | 9       | `ralph/us-28-egg-allowance`                   |
| 29  | `29-us-29-customer-balance.json`                | 10      | `ralph/us-29-customer-balance`                |
| 30  | `30-us-30-change-customer-number.json`          | 8       | `ralph/us-30-change-customer-number`          |
| 31  | `31-us-31-number-decides-the-group.json`        | 9       | `ralph/us-31-number-decides-the-group`        |
| 32  | `32-us-32-one-household-at-a-time.json`         | 9       | `ralph/us-32-one-household-at-a-time`         |
| 33  | `33-us-33-certificate-types-from-settings.json` | 10      | `ralph/us-33-certificate-types-from-settings` |
| 34  | `34-us-34-distribution-session.json`            | 12      | `ralph/us-34-distribution-session`            |
| 35  | `35-us-35-session-receipt.json`                 | 4       | `ralph/us-35-session-receipt`                 |
| 36  | `36-us-36-sessions-not-the-calendar.json`       | 7       | `ralph/us-36-sessions-not-the-calendar`       |
| 37  | `37-us-37-session-overview-and-detail.json`     | 6       | `ralph/us-37-session-overview-and-detail`     |
| 38  | `38-us-38-overviews-and-to-dos.json`            | 6       | `ralph/us-38-overviews-and-to-dos`            |
| 39  | `39-us-39-cards-to-print.json`                  | 10      | `ralph/us-39-cards-to-print`                  |
| 40  | `40-us-40-campaign-reminder.json`               | 10      | `ralph/us-40-campaign-reminder`               |
| 41  | `41-us-41-counter-screen-redesign.json`         | 12      | `ralph/us-41-counter-screen-redesign`         |
| 42  | `42-us-42-shorter-messages.json`                | 6       | `ralph/us-42-shorter-messages`                |
| 43  | `43-us-43-age-on-registration.json`             | 2       | `ralph/us-43-age-on-registration`             |
| 44  | `44-us-46-more-customer-list-filters.json`      | 5       | `ralph/us-46-more-customer-list-filters`      |
| 45  | `45-us-47-free-distribution-session.json`       | 9       | `ralph/us-47-free-distribution-session`       |
| 46  | `46-us-48-datensicherung.json`                  | 11      | `ralph/us-48-datensicherung`                  |

278 stories total — the rows sum to it. Every story cites its source PRD section in its
`description`, so an iteration can read the full context when a criterion is ambiguous.

Batches 01–16 are the MVP user stories from `docs/user_stories_mvp.md`. **Batches 17 onwards are not
among them** — 17 is a structural change to how the finished screens are reached, 18 re-places the
waiting-list signals it introduced, and 19 and 20 finish the `/kunden/neu` restyle, so they run after
the MVP rather than in build order with it. Those four touch only `src/app/**`, `src/i18n/de.ts` and
`tests/e2e/**`. If an iteration of any of them finds itself editing `src/domain` or
`src/application`, it has misread the story.

**Batches 21 to 23 are the three changes DF asked for after using the counter**, and they are the
first post-MVP batches that are _not_ presentation-only:

- **21 (US-22)** removes the week-colour date lookup from `/ausgabe` — a **withdrawn requirement**,
  so it edits `docs/user_stories_mvp.md` and `tasks/prd-us-03-week-colour.md` as well as the screen.
  Presentation, e2e and docs only.
- **22 (US-21)** adds Zurück/Weiter, walking today's group by customer number. Domain + application +
  presentation + e2e; **no schema change and no new port method**.
- **23 (US-23)** adds the "x von y abgeholt" tally and the group list behind it. Domain +
  **one new port method** (`listForDay`) + application + presentation + e2e; still no schema change.

**Batch 24 (US-24)** is the fourth post-counter change DF asked for: the registration screen stops
handing out the lowest free customer number as a read-only figure and offers the whole free pool as a
dropdown, still preselected to the lowest. Domain + application + presentation + e2e; **no schema
change and no new port method** — `takenActiveNumbers()` already answers the query. It touches
`src/app/kunden/neu/**` and `src/i18n/de.ts`, so it shares no file with 21–23 and can follow them in
any order.

**Batch 25 (US-25)** is a correction rather than a feature, and it is the only post-MVP batch with a
**schema change**. A customer number is a slot an archived household releases, so the card number
built from it repeats: Customer1 archived on slot 66 leaves `66k1` on a card nobody collected, and
Customer2 registering on slot 66 is handed `66k1` again — the counter answers „Ausgabe frei" to a
former household's card. US-25 makes a card index count the **slot's** whole run instead of the
record's, so Customer2 starts at `66k2` and the existing `OUTDATED_CARD` verdict does the rest.
Domain + schema + infrastructure + application + one German string + e2e + docs. It **must run after
24**, which is what made choosing a reused number easy in the first place.

Two things about 25 that no earlier batch has needed: it **regenerates `prisma/migrations/`** (DF hold
no real data, so history is disposable — CLAUDE.md), which drops the hand-written partial unique index
on `Customer.customerNumber` unless US-002 puts it back; and it adds a **new port method**
(`highestIndexForNumber`), so every hand-written fake `CardRepository` in the application tests has to
gain it before the suite compiles.

**Batch 26 (US-26)** is a new requirement rather than a correction: DF caps what any one household
pays for a distribution at a **Maximalpreis** — 5,00 € today — which the software has never known
about, so it quotes 11,00 € for four grown-ups and three children where DF collects 5,00 €. The
behavioural change is one line in `priceFor`, because every screen that shows a price already derives
it there; the other six stories exist because the cap must be **configurable, versioned and
auditable** like every other policy value. Domain + schema + infrastructure + application-free
(no use case changes at all) + settings screen + e2e + docs.

Its seven stories group the PRD's nine: `§US-26.1` and `§US-26.2` are one story because adding a
required field to `Settings` breaks the repository, the seed, the server action and every test fake
at once, and there is no reason to pay that twice; `§US-26.5` and `§US-26.6` are one because they are
one screen, one dictionary edit and one browser session; and `§US-26.7` — whose code the typecheck
already forces into story 1 — is checked inside the e2e story that registers the household it needs.

Three things about 26 to hold on to. It is the **second batch with a schema change** and regenerates
`prisma/migrations/` for the same reason 25 did — so the hand-written partial unique index on
`Customer.customerNumber` has to be re-added, this time by US-004. The cap is `Cents | null` and an
**empty field means no cap**, which is a different claim from a cap of `0,00 €` (free for everyone);
`formatEuroAmount(0)` is `0,00`, so the renderer branches on `null` before formatting and the e2e
spec asserts the empty field precisely because losing that branch would be silent. And it adds a
member to the `SettingsChange` union, whose `switch` in `src/app/einstellungen/page.tsx` is
exhaustive — the build fails until US-003 handles the new case, which is the mechanism working.

**Batches 27 and 28 are DF's two pieces of feedback from the testing phase**, and they are a pair:
one quantity that was never real goes away, and one that is real arrives. `local_only/new_requirements_analysis.md`
is the analysis both PRDs were written from. **27 must be merged before 28 is cut** — 28 fills the
tile slot 27 vacates on three screens and adds a card beside the settings grid 27 re-spans. 27 was
merged on 2026-08-24 (PR #120), so that condition is met.

- **27 (US-27)** removes the **portion allowance** entirely: the derivation, the two settings, two
  schema columns, five displays, the German strings and the documents. The price is untouched. It is
  a **deletion**, and its stories run **outside-in — the inverse of every other batch here**: the
  screens stop reading the figure, then the seam stops deriving it, then the two values leave the
  domain and the form together, then the columns leave the schema. Built inside-out the first story
  would break every call site at once. Between story 3 and story 4 the repository writes a literal
  `0` into columns that still exist; that is deliberate and flagged in both stories. The failure mode
  is a **survivor** — one `Stat`, one dictionary key, one comment — so story 5 makes
  `grep -ri portion src/ tests/ prisma/` returning nothing an acceptance criterion.
- **28 (US-28)** adds the **egg allowance**: a count derived from the number of persons in the
  household, shown at the counter, on the customer record and in the live household editor, under a
  rule DF edit themselves. It is the **first list-valued policy value**, and that is where the work
  is: a validated staircase (sorted, no duplicate thresholds, strictly rising), a **child table**
  `EggAllowanceRow` on `SettingsVersion` (ADR in story 9), a repeating add/remove table on the
  settings screen, and a **row-by-row** diff in the Änderungsverlauf. Two things to hold on to. Its
  `SettingsChange` variant is **the only one without `from`/`to`** — a list's change is a set of row
  changes, and printing two whole rules side by side is the restatement the history was rewritten to
  stop doing. And between story 2 and story 6 the settings action passes an **empty rule**, so saving
  the form on that branch erases the rule mid-batch; that is why story 6 is in this batch and not a
  follow-up.

**Batch 29 (US-29)** is the customer balance, and it is the first change to what a hand-out _is_
since US-05 recorded one. A hand-out is currently paid or not paid — a boolean and a checkbox — and
reality has a third case DF have been keeping in the Excel list by hand: the household owes 5,00 €
and hands over 2,00 €, or, rarely, hands over more so as not to remember it next week. The flag
becomes an **amount**, and one **balance** per customer is derived from the hand-out history:
`Σ (paidCents − priceCents)`, with `amountToPay = max(0, priceCents − balance)`. Domain + schema +
infrastructure + application + both screens + e2e + docs and an ADR.

Four things about 29 to hold on to. **The sum is against the price, not against the amount asked
for** — otherwise a credit is never consumed by the week it pays for and a household with 3,00 €
credit and a 2,00 € price eats free for ever; the PRD's worked table and one named test pin it, and
it is the single most likely thing for a later reader to "correct". **The balance is never stored**,
which is what makes removing a hand-out return it for free and is why the batch's last story writes
ADR-015 rather than a fourth exception to derive-don't-store. It is the **fifth batch to regenerate
`prisma/migrations/`** (DF confirmed on 2026-08-28 that they still hold no real data), so the
hand-written partial unique index on `Customer.customerNumber` has to be re-added again. And like
27 and 28 it carries a **deliberate intermediate state**: between story 3 and story 4 the use cases
bridge the old boolean into an amount (`paid ? priceCents : 0`), which is exactly today's behaviour,
so the app stays green — that is why story 4 is in this batch and not a follow-up.

Story 3 renames the port method `setPaid` to `setPayment`, so every hand-written fake
`DistributionRecordRepository` gains it in the same commit — including the one in
`read-group-roster.test.ts`, which implements the port in full and has nothing to do with payments.

**Batch 30 (US-30)** is the fifth change DF asked for after the testing phase, and it undoes a rule
the project wrote down twice: a customer number is decided at registration and never again. DF have
reasons the software cannot see for wanting a particular household on a particular number — a
returning family going back to the number their neighbours know them by, a block of numbers kept
together, a number typed in wrongly and noticed a week later — so the US-24 choice is extended to a
household already on the register. The move and the **new card** are one act and one transaction:
there is no state in which a household holds 23 and carries a card printed `5k4`. Domain +
application + one new port method on each repository + presentation + e2e + docs and an ADR.

Four things about 30 to hold on to. It is the **first post-MVP batch with no schema change at all** —
every column it needs exists, `Card.reason` is a string the domain validates, and it must **not**
touch `prisma/migrations/`, which keeps ADR-009 out of it entirely. **No card is ever re-labelled**:
the cards left on the vacated slot are exactly what makes that slot safe to hand out again (slot 5
has seen four cards, so the next household starts at `5k5`), and re-labelling them under 23 would
have the next household printed a `5k1` that already exists — this is the single thing an implementer
will get wrong, and `read-card.ts`'s `numberOf` is the one line where it happens. It **reverses a
written decision**: ADR-007 calls `Card.customerNumber` a key that "snapshots nothing … and is never
read as the card's number", and both halves stop being true, which is why the last story writes
ADR-016 and corrects ADR-007, ADR-008, the root `CLAUDE.md`, `schema.prisma`, `ports.ts` and the
German record hint. And it adds **two new port methods** — `CustomerRepository.changeCustomerNumber`
(the transactional one) and `CardRepository.highestIndexByNumber` — plus a required field on
`IssuedCard`, so every hand-written fake and every card fixture has to gain them in the story that
introduces them or the suite does not compile. That is why the PRD's infrastructure section
(`§US-30.6`) is spread across stories 2, 3 and 4 rather than being a story of its own: the adapter,
the port and the fakes break together and there is no reason to pay that three times.

Batches 27, 28 and 29 all **regenerate `prisma/migrations/`** — the third, fourth and fifth batches
to do so — so the hand-written partial unique index on `Customer.customerNumber` has to be re-added
each time, and `schema.test.ts` is what catches it if it is not.

**Batch 32 (US-32)** is the sixth change DF asked for after using the counter, and it is **two
changes in one batch** because they are one screen and largely one set of files —
`src/app/ausgabe/page.tsx`, `src/i18n/de.ts`, `tests/e2e/serve.spec.ts`. Split into two batches the
second would cut its branch from a `main` the first had just rearranged, which is the conflict point
1 below exists to prevent. `local_only/ausgabe_screen/refined-requirements.md` is DF's own feedback
both halves were written from.

- **A — the walk is withdrawn.** `Zurück`/`Weiter` (batch 22, US-21) step through today's group in
  customer-number order. DF do not call households that way: they call them in **blocks** ("everyone
  from 1 to 30 now") and within a block households arrive in whatever order they turn up, so the
  person at the counter is almost never the next number. The buttons were not wrong; the assumption
  behind them was. Stories 1–3 remove it **outside-in** — screen, then use case, then domain, the
  inverse of every other batch except 27 — and story 9 records the withdrawal in the documents that
  asked for it, exactly as batch 21 did for the week-colour lookup.
- **B — a recorded hand-out clears the screen.** Everything on screen about a served household is
  finished business while the next person is already at the counter. After the write `/ausgabe`
  returns to its initial state and a confirmation at the **top** names the customer number, the name,
  the amount and the time, with a „Korrigieren" link one click back. Stories 4–7, inside-out.

Four things about 32 to hold on to. **`readGroupRoster` survives the withdrawal** — batch 23's tally
and list are built on it, and so is `isEmpty`, which reads as walk vocabulary and is in fact the
group list's own empty state; only `previous`, `next` and the `rawQuery` positioning go. **The
confirmation carries the customer number and nothing else**: name, amount and time are read back
through `lookupCustomer` on the page the redirect lands on, because carrying four facts as query
parameters would put a household's name in the address bar and let the banner disagree with the
record it describes. **Only a successful write clears the screen** — the overpayment question and
every refusal keep the household and the question standing, and a saved correction keeps its
confirmation where it is made. And it carries **two silent traps**, neither of which fails an
existing test: `recordAttendance` evaluates the verdict _before_ `canRecord`, so a verdict that now
knows the day's record turns a duplicate hand-out into `NotClearToServe` and rewords the counter's
refusal; and `CertificateControls` derives its `expired` prop from the verdict _kind_, so a served
household loses its reminder controls on re-lookup once `ALREADY_SERVED_TODAY` outranks
`CLEAR_TO_SERVE_CERTIFICATE_EXPIRED`. Stories 5 and 6 fix both deliberately.

It is also the **first post-MVP batch since 30 with no schema change at all**, and it adds no port
method: every fact it needs is already loaded by `lookupCustomer` and `readGroupRoster`. A story that
finds itself editing `prisma/`, `src/infrastructure/` or `src/application/ports.ts` has misread it.

Batches 21 to 23 all edit `src/app/ausgabe/page.tsx`, so the "merge before starting the next batch"
rule is load-bearing here for the same reason it was for 19 and 20. **Run them in this order**: 21 frees the
vertical space, 22 creates `read-group-roster.ts`, and 23 extends that same file rather than adding a
second use case that would load the group a second time.

**19 and 20 are the only batches that edit an existing spec**, and they are the reason the "merge
before starting the next batch" rule matters more than usual here: both change
`tests/e2e/reregistration.spec.ts`, so starting 20 before 19 has merged gives 20 a branch cut from a
`main` that does not have 19's edit, and the two will conflict. `docs/ui_redesign_kunden_neu.md` §12
records why the edits are needed — Playwright cannot reach a control inside a closed `<details>`.

**Batch 33 (US-33)** is DF's first request that is not about the counter: the **Art des Nachweises**
is asked for on four screens and asked for as an empty text box on all four, so the same half a dozen
answers are retyped week after week and arrive in four spellings. DF get a list they maintain on
`/einstellungen` and a native drop-down wherever the type is asked for, with **„Sonstiges"** opening a
free-text field so a notice nobody has configured is still recordable without leaving the form. Domain

- schema + infrastructure + application + settings screen + four forms + e2e + handout + an ADR.

Four things about 33 to hold on to. **The list is deliberately not a policy version**: `SettingsVersion`
is append-only so a past hand-out can be re-priced (ADR-005), and a certificate's type is already a
string on the record, so nothing resolves it and versioning the vocabulary would append a policy
version for every word DF add — it is a table of its own, edited in place and audited on change
(ADR-019). It is the **eighth batch to regenerate `prisma/migrations/`**, so the hand-written partial
unique index on `Customer.customerNumber` has to be re-added again, this time by story 2. It carries
one **silent trap**: a form pre-filled from an archived record (US-11.3) or a promoted waiting-list
entry (US-12.4) whose type is not configured must land on „Sonstiges" with the old wording intact —
substituting a near match or blanking the field would rewrite a household's record without saying so.
And **`Eligibility` keeps its shape** in `tests/e2e/registration-form.ts`, so no existing spec changes:
if a spec needs editing, the control is wrong, not the spec.

**Batches 34 to 37 are one piece of work in four parts**, and they are the first batches since the
MVP that have to run **in order and without a gap**. DF's requirement document
(`local_only/manually-start-ausgabe/refined-requirements.md`, agreed 19.09.2026) replaces the
calendar as the basis of a distribution: the week anchor and the distribution weekday decided which
group collected, who was eligible, how far through the group the afternoon was, how many
distributions a household had missed and how long a record stayed correctable — and the real process
has none of that, because DF merge the groups for a while, cancel a Thursday and hold extra
distributions. From now on the basis is the **Ausgabetermin** that actually took place, started and
ended by a human being.

- **34 (US-34)** is the core and the largest batch the project has run. Requirements **A** and **B**
  ship together — without A there is no session for B's hand-outs to belong to, and without B a
  session is a row nothing reads. Domain + schema + infrastructure + application + both screens +
  e2e + docs and ADR-020. It regenerates `prisma/migrations/` (the ninth batch to) and adds a
  **second hand-written index** beside the partial unique one on `Customer.customerNumber`: SQLite
  is what refuses a second running session. Its largest hidden cost is **ten existing e2e specs**
  that record a hand-out and now need a session started first, which is why that is a story of its
  own (story 10).
- **35 (US-35)** captures the household's state when a session ends — the hand-out becomes the
  receipt of who stood at the counter. **It has an expiry date, and it is the only batch in the
  project that does**: every session ended before the freeze rule exists is lost to the detail view
  for good, because a name and a household's members are overwritten by ordinary editing. It must
  merge immediately after 34. Nothing in it is visible; 37's e2e is what proves it.
- **36 (US-36)** finishes the removal: the no-show count walks **sessions** instead of calendar
  weeks — every cancelled week in that walk is a miss nobody made today — and the week anchor and
  the distribution weekday leave settings, schema and domain without replacement, taking
  `weekColour.ts`, `distributionDay.ts` and `get-week-colour.ts` with them. **`berlinDayKey` is not
  among them**, though the PRD was written saying so: the 13-year boundary has called it since
  US-13.1, because a birthday turns over at Berlin midnight. What leaves is the Berlin-day
  _matching_ of attended days inside the walk (corrected in both documents, 2026-09-20).
- **37 (US-37)** is the two screens: `/ausgabetermine` and `/ausgabetermine/[id]`. No schema change,
  no new domain rule, no new ADR — the one edit to `src/domain/` is the `DistributionSessionNotFound`
  code, a typed error rather than a rule, which `TIERS` in `src/app/notice-tier.ts` fails the build
  over until it is tiered. Its two names are chosen against their near neighbours and neither may be
  tidied: the route is `/ausgabetermine` and not `/ausgaben`, one letter from the counter screen, and
  the dictionary key is `distribution.pastSessions` and not `distribution.sessions`, one letter from
  the `distribution.session` US-34 wrote for the afternoon under way.

Three things to hold on to across the four. **The order is the requirement's own** (§4 of the
document): A+B, then the freeze, then D, then the screens — and 35 is the one that cannot be
deferred. **Two port methods change name and shape in 34** (`listForDay` → `listForSession`,
`findOnDay` → `findInSession`), so every hand-written fake in the application tests changes with
them in the story that introduces them or nothing compiles. And **the guard order in
`recordAttendance` is load-bearing**: US-32.5 documented why the once-per-day check comes before the
verdict, and the once-per-session check inherits that position — reordered, a duplicate write is
reported as an eligibility refusal and the counter reads the wrong sentence back.

**38 (US-38)** gives the lists a place before a third one arrives: a fifth nav tab, **Übersichten**,
where every list DF look something up in is a tile with its size (0 included), and a block **„Zu
erledigen"** on Start that appears only while something is due. Presentation plus **two application
use cases** (`readOverviews`, `listToDos`) that measure the lists they stand for rather than counting
anew, so Start and Übersichten cannot disagree. No schema change, no port method, no domain edit, no
ADR — and no URL moves: `/ausgabetermine` and `/karten-neuausstellung` only change which tab they
mark. Its e2e is the fifth isolated spec, because „nothing due" is a claim about the whole register.

**39 (US-39)** is the first list that arrives into that place: **„Karten drucken"**, every household
whose current card DF have not yet ticked off as printed, with a checkbox „Karte ist bereits
gedruckt" on every card issued by hand. A **schema change** — `Card.printedAt`, nullable, with the
migration history regenerated and **both hand-written partial indexes re-added** — plus one port
method (`CardRepository.setPrintedAt`, the only write to a card row after its insert), two domain
functions (`markPrinted`, `unmarkPrinted`), three typed errors (`CardAlreadyPrinted`,
`CardNotPrinted`, `CardSuperseded`) and ADR-022. Its e2e is the sixth isolated spec.

**40 (US-40)** is the **„Aktionserinnerung"**: one checkbox per household, named by DF and switched
on and off in the settings, ticked at the counter or in the customer record, never by serving. A
**schema change** — `CampaignReminder` and `CampaignReminderTick`, with the migration history
regenerated and now **three hand-written partial indexes** (`one_active_campaign_reminder` beside
the two before it) — and **one new port**, `CampaignReminderRepository`. It makes two exceptions to
the project's rules, each with an ADR: switching off **deletes every tick**, the fourth exception to
the no-delete rule (ADR-023), and **the individual tick is not audited**, the second gap in the
audit rule beside ADR-020's (ADR-024). Code says `CampaignReminder` throughout and never bare
`Reminder`, which is the US-06 certificate reminder's. Its e2e is the seventh isolated spec.

## Regenerating

These files are derived from `../prd.json` by grouping on the cited source PRD. If you edit the
combined file, re-split it rather than hand-editing both — and keep the two rehomed stories in mind,
since they are the only places the grouping is not purely mechanical.
