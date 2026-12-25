# Design

## Context

`readCard` (`src/application/customers/read-card.ts`) builds the card view: the card run from
`CardRepository.listCards`, the issue counts, and — through `describeAllowance`, the seam the
counter reads — today's composition and the price. That is why its deps carry the settings. The
card row already holds what the card was issued with as `IssuedCard.countsAtIssue`, read today only
by `listCardsDueForReissue` and by the counter's remark (`lookup-customer.ts`), both through
`staleCardReason` in `src/domain/card/staleCard.ts`.

`listCardsDueForReissue` decides who is listed in two places: the query reads only `ACTIVE`
households, and `staleCardReason` decides whether the counts differ. The card view must agree with
that list exactly (spec: „The card view says when the household no longer matches").

`/kunden/[id]/karte/page.tsx` renders the card as one bordered `<section data-testid="customer-card">`
— the part DF copy — followed by the replaced cards and `ReissueControls`, whose only replacement is
„Karte neu ausstellen (Verlust)".

## Goals / Non-Goals

**Goals:**

- The card view reads nothing but the card row and the household's members; no settings.
- One rule decides „this household's card is due for a replacement", read by the list and the view.

**Non-Goals:**

- No change to `CardRepository`, `CustomerRepository` or the schema.
- The counter's remark keeps its own reading (any status), which the spec does not touch.

## Decisions

### D1 — The counts are the card's `countsAtIssue`

**Chosen:** `CardView` carries `countsOnCard` off the current card instead of `composition`.
**Beat:** today's composition (the gap this change closes); re-taking the counts when a card is
ticked off as printed (breaks „never updated" — `printedAt` is the one later write, ADR-022 — and
would need an ADR of its own); refusing „Gedruckt" while the counts differ (blocks DF while they
write, and the view still drifts once the paper exists).

### D2 — The price leaves the view, and the settings leave `readCard`

**Chosen:** no price, so `describeAllowance` and `ReadCardDeps.settings` go. **Beat:** a price from
the counts at issue under today's settings (a figure that is on no paper card and could match
neither the card nor the counter); a price stored on the card row (a „just store it" with no
argument of the kinds `CLAUDE.md` lists). The record and the counter keep the amount asked for.

### D3 — One domain predicate for „due for a replacement"

**Chosen:** `dueForReissue(status, onCard, today)` beside `staleCardReason` in `staleCard.ts`: the
reason when the household is `ACTIVE` and the counts differ, `null` otherwise.
`listCardsDueForReissue` and `readCard` both call it; the list's `ACTIVE` query stays, as the read it
already is. **Beat:** `readCard` checking `status === "ACTIVE"` inline — the same rule decided in two
places, which is the finding US-49's review raised. Landed as its own refactor commit before the
view uses it.

### D4 — `CardView` carries the mismatch as one optional value

**Chosen:** `changed: { reason: StaleCardReason; countsToday: HouseholdComposition } | null`, so the
page cannot show today's counts without the reason that makes them relevant. `composition(members,
today)` is computed once in `readCard`. **Beat:** two independent fields (`countsToday` always set),
which would invite a screen to show today's counts again.

### D5 — The line sits below the card box, as plain text with a link

**Chosen:** a `<p>` after the `customer-card` section — never inside it, so nothing on it reads as
part of the card — with `de.customers.cardView.changed(countsValue)` and a `next/link` to
`/karten-neuausstellung` labelled `de.cardsDue.heading`. No `Notice` (it answers no action,
`ui_styling_guide.md` §7), no tint (§5: an out-of-date card is never a warning — the list is
deliberately no alert queue), no icon (§12). It earns its place under §8: it states what the screen
otherwise hides. **Beat:** a hint inside the card box (copied onto paper); a link to the loss
replacement on the same page (a household that changed did not lose its card, and US-09 counts
losses).

### D6 — The group is read off the card's own number

**Chosen:** `groupOf(current.customerNumber)`, like `cardNumber` beside it. **Beat:** the holder's
number, which gives the same value for the current card (ADR-017) but states it off the household
rather than the card. No visible change; it makes the view consistent with D1.

**Revised during apply:** no test pins the group to the card's slot. For the current card the two
numbers are always equal (ADR-017), so such a test could not fail. The absent price has no unit test
either, since `CardView` has no field to carry one; `card.spec.ts` proves no price is on screen.

### Audit

None: the card view is a read, and no state changes.

### Architecture record

No chapter becomes wrong: none describes the card view's figures, and `CLAUDE.md`'s paragraph on
`Card.grownUpsAtIssue` already says what the view now does. No ADR — the change is easy to reverse
and rests on a rule already recorded. The `CardView.composition` comment („there is no stored count
to fall behind them") goes with the field.

## Risks / Trade-offs

- [The office used the card view to read a household's price] → the record shows the price, and the
  handout's „Karten drucken" sentence says what the view now shows.
- [e2e specs that read counts on the view assume today's counts] → `card.spec.ts` and `eggs.spec.ts`
  open a card issued the same day, so both readings agree; they are run before implementing so it is
  a fact which tests are red.
- [A card issued and changed on the same afternoon] → the line appears at once; that is correct, the
  card on paper would be wrong.
