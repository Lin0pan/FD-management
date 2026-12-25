# Proposal

## Why

Some notes must be acted on at the next hand-out: a reprinted card is waiting at the counter, a
message has to be passed on. Today nothing tells the note that matters this afternoon from the one
that has said „Diabetiker" for a year, and the note stands at the very bottom of the counter's mask,
below the serve button. Staff serve, the household leaves, and the card stays in the drawer.

## What Changes

Today every household has one free-text „Bemerkung" (`customer-record`), edited in the record and in
place at the counter, where it is shown at the foot of the mask after a lookup (`counter-handout`).
Nothing marks a note as wanting attention, and nothing about it changes how a lookup looks.

- A household gains one switch, „Bei der Ausgabe beachten", **off by default**. It belongs to the
  household, not to a session, and it can be switched on and off in the customer record and at the
  counter, at any time, with or without a running session. It saves at once.
- It can be switched on with an empty note.
- While it is on, a lookup at the counter shows a banner „Bemerkung beachten" at the top of the mask,
  above the verdict, with a button „Gesehen" that switches it off. The banner carries no text of the
  note: it sends staff to the note at the foot of the mask, where they read it.
- The banner blocks nothing: the verdict, the serve button and its keyboard flow are unchanged.
  Serving does not switch it off; only a person does.
- While it is on, the household's row in the counter's session list carries a mark, so whoever sets
  up the counter can see whose card has to be ready.
- A blocked household shows the banner as well. An archived one shows neither banner nor switch, and
  archiving leaves the flag as it was.
- Switching on and switching off each write an audit entry, without the note's text.
- It gets a name and a glyph of its own: „Erinnerung" already names the certificate reminders and
  the „Aktionserinnerung", and `BellRing` is registered for the latter
  (`ui_styling_guide.md` §12).

**Non-goals**

- No second text field: the flag points at the existing note, and a one-off line such as „neue Karte
  aushändigen" is deleted from the note by hand when it is done.
- No confirmation, reason or acknowledgement required before serving.
- No automatic switch-off — not on serving, not on ending a session, not on printing a card.
- No switch on the registration form, on the card-printing list or in the waiting list.
- No column or filter in „Kunden verwalten", no row in „Zu erledigen", no tile in „Übersichten".
- No change to the verdict, the price, the egg allowance, cards or a session's receipt.

**Users affected:** the counter, who see and dismiss the banner; the office, who switch it on —
typically after printing a card.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `customer-record`: the note gains the switch „Bei der Ausgabe beachten", with its audit entries
  and its place in an archived, read-only record.
- `counter-handout`: the banner with „Gesehen" after a lookup, the switch among what can be managed
  at the counter, and the mark in the session's household list.

## Impact

- `prisma/schema.prisma` — one boolean on `Customer`, default false; migration history regenerated
  (pre-release).
- `src/application/ports.ts`, `src/infrastructure/prisma/customer-repository.ts` — read and write
  the flag.
- `src/application/customers/` — a new use case to switch the flag; `lookup-customer.ts`,
  `read-customer.ts` and `distribution/read-counter-roster.ts` carry it in their views.
- `src/app/kunden/[id]/`, `src/app/ausgabe/` — the switch, the banner, the list mark;
  `src/app/accents.ts` gains an accent; `src/i18n/de.ts` the strings.
- `docs/guideline/ui_styling_guide.md` §12 (the glyph), `docs/handout/betriebsanleitung.md`.
- No new dependency.
