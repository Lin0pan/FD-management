# Design

## Context

See proposal.md for the motivation. Mock-up, agreed with DF's developer on 2026-12-28:
https://claude.ai/artifact/6G5Gzc9DjhDK4jerr4jGHo

Most of it exists. `/kunden` and the counter's roster share `CustomerCells`
(`src/app/kunden/customer-cells.tsx`), whose `mark` slot only the roster fills, with
`NoteAttentionMark`. `listCustomers` already puts `noteAttention` on every row, but as stored: an
archived household's flag survives archiving (US-51, D7), and the roster never lists one, so nothing
has had to hide it. `lookupCustomer` does hide it, inline: `null` for an archived household.

## Goals / Non-Goals

**Goals:**

- One rule for „does this household's note want attention", asked by the list, the record and the
  counter's lookup.

**Non-Goals:**

- No new write, audit entry, column or port method: this change only shows what is stored.

## Decisions

### D1 — The counter's own mark, in the existing slot

**Chosen:** `/kunden` passes `NoteAttentionMark` to `CustomerCells`, as `session-households.tsx`
does. The slot already takes its width from the name, so the column stays within the 1100px fit
(`ui_styling_guide.md` §3, §12). **Beat:** a column of its own — nine columns already fill the width,
and most rows would be empty.

### D2 — No filter

**Chosen:** the mark alone. **Beat:** a filter „Bemerkung beachten" — it would shorten the scan
through a register of some 240 households, but DF asked for the mark, the form already carries many
filters, and one can be added later without undoing anything here.

### D3 — An archived household is never marked, decided in the domain

**Chosen:** `noteAttentionOf(customer)` in `src/domain/customer/customer.ts`: the flag, or `null` for
an archived household. `lookupCustomer` uses it in place of its inline condition, `readCustomer`
carries it as `CustomerCardView.noteAttention`, and `listCustomers` sets a row's `noteAttention` to
whether it is `true`. The pages only read the answer. **Beat:** marking whatever is stored — nobody
will serve that household, and its read-only record offers no switch to clear the mark. **Beat:** a
status check in each page — the rule would then stand in three places, two of them in `app/`.

### D4 — The mark is not a control and quotes nothing

**Chosen:** as at the counter. The name beside it already leads to the record, where the note and the
switch are. **Beat:** a click target or a hover text — a hover is out of reach on touch, and it would
show the note in a list that is open on a shared screen.

### D5 — Not in the Excel file

**Chosen:** `workbook.ts` stays as it is. **Beat:** a column — the mark is a note to self until the
next hand-out, stale the day after the file is saved.

### D6 — The whole „Bemerkung" card is edged, with the glyph beside its heading

**Chosen:** a coloured edge on the `Card` (§5, „one `Card` a coloured edge") and `NoteAttentionMark`
beside the `h2`, not inside it, so the heading is still read as „Bemerkung". The white fill stays:
staff type in this card. The glyph means the colour is not the only sign (§5, §12). **Beat:** a
coloured border on the text field — its border already says focused and refused (§7). **Beat:** the
accent's fill — it would put a tint behind a form.

### D7 — A two-pixel edge, as an export of its own

**Chosen:** `NOTE_ATTENTION_EDGE` in `accents.ts`, beside `NOTE_ATTENTION_ACCENT`: the same fuchsia as
border plus a 1px ring, since the mock-up showed one pixel to be too faint, and a ring moves nothing
when it appears. A second weight of a meaning belongs there (§5); the guide's table gains the row.
Fuchsia, not the violet of the campaign reminder, which can stand on the same page.

Revised during apply: the ring departs from §5's „only its colour changes" (two-axis review), so the
guide gains the exception.

### D8 — The edge follows the save, not the click

**Chosen:** the page reads the view, and `setNoteAttentionAction` already revalidates the record, so
glyph and edge change when the server has answered; a refused change never shows them. **Beat:**
sharing the switch's optimistic state — it would turn the section into a client component to gain a
fraction of a second. The action also gains `revalidatePath("/kunden")`, now that the list shows the
flag.

## Architecture record

No ADR: nothing here is hard to reverse. Chapter 12's „Note attention" row says where the mark is
shown and becomes incomplete, so it is updated. Chapter 8 stays true: no new state change, hence no
new audit entry.

## Risks / Trade-offs

- [In a full register, the marks are found by scrolling] → the accent is the only fuchsia in the
  table; D2 leaves the filter open.
- [`noteAttention` on a list row now means „show the mark", not „as stored"] → its doc comment says
  so; the list's other reader, the workbook, does not read it.
