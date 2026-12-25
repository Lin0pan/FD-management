# Proposal

## Why

„Kundenkarte" is what DF copy onto the paper card, but it shows the household as it is **today**,
while the record keeps the counts the card was **issued** with. Issuing and copying can be days
apart, so a birthday or an edited household in between puts other counts on paper than the record
says were printed — and „Karten neu ausstellen" and the counter's remark then flag a card that is
correct on paper, inviting a replacement under a new card number for nothing. The same view also
stops matching the paper the moment a household changes after printing.

## What Changes

Today the card view shows the card number, the name, the group, „Erwachsene (ab 13 Jahren)",
„Kinder (unter 13 Jahren)" and „Preis", the counts and the price worked out from the household as of
today, followed by the issue day, the reason and the printed day. Its only replacement is the one
for a lost card.

- The card view shows the **digital card**: the counts the card was issued with, never today's.
  It is what the paper says once DF have ticked it off as printed.
- „Preis" leaves the card view. It is not on DF's paper cards, and it follows the settings as well as
  the counts; the record and the counter keep showing the amount asked for.
- When an active household no longer matches its card, a line below the card — never inside the part
  DF copy — says so with today's counts, and links to „Karten neu ausstellen", where the replacement
  carries the reason „Geänderte Haushaltszahlen". A card that still matches shows no line.
- The group shown is the card's own, read off the number it was issued under, like the card number
  beside it. For a household's current card that is the group it holds today, so nothing visible
  changes.

**Non-goals**

- Nothing stored changes, and nothing new is stored: no price on the card row, no counts rewritten
  when a card is ticked off as printed.
- No refusal to tick a card off as printed while its counts are out of date.
- No change to „Karten neu ausstellen", „Karten drucken", the counter's remark or the replacement
  for a lost card. The line links to the list; it offers no replacement of its own.
- No line for a blocked or archived household, which „Karten neu ausstellen" does not list either.

**Users affected:** the office, copying cards and looking a card up. The counter is unchanged.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `customer-cards`: „The card view" shows the counts at issue and no price, and gains the line for a
  household that no longer matches its card.
- `pricing-and-allowances`: the card view leaves the screens that show the price („One price, worked
  out wherever it is shown", „There is no portion allowance").

## Impact

- `src/application/customers/read-card.ts` — the view carries the counts at issue and why they no
  longer match, instead of today's composition and the allowance; its deps lose the settings.
- `src/app/kunden/[id]/karte/page.tsx`, `src/i18n/de.ts` — the price tile goes, the line comes.
- `tests/e2e/age-13.spec.ts` and one new case for an edited household; `card.spec.ts` and
  `eggs.spec.ts` read the view and are run before implementing.
- `docs/handout/betriebsanleitung.md` — „Karten drucken" gains one sentence.
- No schema change, no new port method, no new dependency, no audit entry (a read).
