# Proposal

## Why

DF will type their existing households in by hand before the go-live, and many of those households
already carry a paper card above `k1`. The software cannot take such a card over, so DF would have to
reprint every one of them, or old, lost cards would become valid again.

## What Changes

Today a registration always issues the card one above the highest ever issued under the customer
number, so `33k1` on a number nobody has held, and staff can neither see nor change that beforehand.

- „Zuordnung" gains „Kartennummer" below „Kundennummer": the customer number and the `k` are shown,
  the index after it can be typed. It opens on the index the software would choose anyway.
- Staff can raise the index up to 99, never lower it below that suggestion, since a lower one may
  have been issued before. Skipped indexes stay unused for good.
- Choosing another customer number puts the field back on that number's suggestion.
- Every later card counts on from the chosen one: after `33k4` comes `33k5`.
- The audit entry names the card number when staff chose another one than suggested.

**Non-goals**

- No editing of a card number after registration. An index typed too low is corrected by reissuing
  until it matches the paper card; one typed too high costs the household a new card.
- No choice of index on a reissue or on a number change.
- No new warning at the counter when a card higher than the recorded one is typed: staff compare the
  paper card with the one on screen.
- „Karte ist bereits gedruckt" stays unticked by default. A forgotten tick is made up for under
  „Karten drucken".
- No original issue date and no original counts: the card is recorded as issued on the day of entry,
  with that day's counts. DF make sure the paper cards are correct.
- No import: entering the households by hand is DF's decision.

**Users affected:** the office, mostly while entering the existing households. A registration where
nobody touches the field works as before.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `customer-cards`: the first card's index can be chosen within limits; a new card no longer always
  carries exactly the next index.
- `customer-registration`: what the registration's audit entry names.

`waiting-list` registers by „every rule of a walk-in registration", so it takes the field over without
a change of its own. `customer-numbers-and-groups` and `counter-handout` name card numbers, but none
of their requirements change.

## Impact

- `src/domain/card/cardNumber.ts`, `src/domain/errors.ts` — which indexes can be chosen, and the
  refusal.
- `src/application/customers/` — `propose-registration.ts` and `register-customer.ts`; the
  waiting-list promotion passes the choice through.
- `src/app/kunden/neu/`, `src/app/warteliste/[entryId]/registrieren/actions.ts`,
  `src/app/notice-tier.ts`, `src/i18n/de.ts`.
- `docs/architecture/` chapters 6, 9 and 12, `docs/handout/betriebsanleitung.md`.
- No schema change, no migration, no new dependency.
