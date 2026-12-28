# Proposal

## Why

DF like the mark that „Bei der Ausgabe beachten" puts beside a name at the counter, and want to see
at any time which households have a reminder standing — also when no distribution is running. The
counter's list exists only during a session, so today the only way is to open records one by one.

## What Changes

Today a household whose note wants attention (US-51) shows a banner at the counter and a glyph
beside its name in the running session's list. „Kunden verwalten" shows nothing, by a stated
non-goal of US-51, and in the record only the ticked box under the note says so.

- In „Kunden verwalten" the same glyph stands beside the name of every household whose switch is on,
  blocked ones included, with or without a running session. This reverses US-51's „no column" there:
  DF have since asked for it. It is a mark beside the name, still not a column.
- In the customer record, the „Bemerkung" card wears the glyph beside its heading and an edge in the
  same colour while the switch is on, so whoever comes from the list finds the note at once.
- An archived household shows neither, whatever its switch was left at.

**Non-goals**

- No filter for marked households, no sort order, no count and no tile: DF asked for the mark; a
  filter can follow if scanning proves too slow.
- The glyph is not a control: no click, and no preview of the note's text.
- Nothing in the Excel file: a reminder is a working mark, not register data.
- No change at the counter, to the switch itself, or to who may switch it off and when.

**Users affected:** the office, preparing between distributions. The counter's screens are unchanged.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `customer-list`: a mark beside the name of a household whose note wants attention.
- `customer-record`: the „Bemerkung" card stands out while the switch is on.

`counter-handout` names the mark too, but none of its requirements change.

## Impact

- `src/domain/customer/` — one function saying whether a household's note wants attention.
- `src/application/customers/` — `list-customers.ts`, `read-customer.ts` and `lookup-customer.ts`
  answer through it.
- `src/app/kunden/page.tsx`, `src/app/kunden/[id]/` (page and action), `src/app/accents.ts`.
- `docs/guideline/ui_styling_guide.md` §5 and §12, `docs/handout/betriebsanleitung.md`,
  `docs/architecture/12-glossary.md`.
- No schema change, no new German string, no new dependency.
