# Design

## Context

The note is `Customer.notes`, written only by `updateNotes`
(`src/application/customers/update-notes.ts`, audit event `customer.notesUpdated`, no text in the
entry) through `updateNotesAction` in `src/app/kunden/[id]/actions.ts`. The record edits it in
`notes-editor.tsx`; the counter reuses the same action in place in `ausgabe/notes-controls.tsx`, at
the foot of the mask.

The nearest existing shape is the campaign checkbox (US-40): per household, saves at once, shown at
the counter and in the record (`campaign-reminder-field.tsx`, `setCampaignReminderReceived`). It
differs in three ways that matter here: it is deliberately unaudited (ADR-024), it lives in a table
of its own because it belongs to a campaign, and it is painted to stand out while _off_.

The counter reads the household through `lookupCustomer` (`lookup-customer.ts`) and the session list
through `readCounterRoster` (`distribution/read-counter-roster.ts`), whose rows reuse the customer
list's `CustomerCells`.

## Goals / Non-Goals

**Goals:**

- One stored fact, one use case that writes it, one audit pair — read by the record, the lookup and
  the roster.
- The banner reaches the eye of whoever stands at the counter without changing what they press.

**Non-Goals:**

- No change to `updateNotes`, `updateCustomerDetails` or any other writer: no existing write touches
  the flag, and the flag touches no other field.
- No new UI primitive: the switch is the `Checkbox` the campaign field already uses.

## Decisions

### D1 — A flag on the existing note, not a reminder text of its own

**Chosen:** a boolean beside `notes`; the banner points at the note and does not repeat it — staff
read the note where it stands (DF, after the mock-up). **Beat:** the banner quoting the note — one
text shown twice on one mask. **Beat:** a short reminder text
cleared by „Gesehen" — cleaner for one-off messages, but a second free-text field beside the note,
and DF asked for a flag. The cost — a one-off line left in the note after „Gesehen" — is met by the
handout telling staff to delete it, with the note editor on the same screen.

### D2 — Its own name and glyph: „Bei der Ausgabe beachten", `MessageSquareWarning`

**Chosen:** the switch reads „Bei der Ausgabe beachten", the banner „Bemerkung beachten", the glyph
lucide `MessageSquareWarning`, registered in `ui_styling_guide.md` §12 as „the note wants attention
at the hand-out", role _tone_. **Beat:** a bell and the word „Erinnerung" — `BellRing` is spoken for
by the campaign reminder (§12) and stands on the same mask, and „Erinnerung(en)" already names the
certificate reminders and the „Aktionserinnerung". The glyph is `aria-hidden` in the banner, where
the heading says it; in the roster it replaces the words and carries `aria-label` off the same
`de.ts` key (CLAUDE.md, icons).

### D3 — A new accent, `NOTE_ATTENTION_ACCENT`

**Chosen:** a new named export in `src/app/accents.ts` and its row in §5's table, a hue no other
meaning holds — fuchsia (`border-fuchsia-500 bg-fuchsia-100 text-fuchsia-900`) proposed, kept only
if the `playwright-cli` look finds it 7:1 and distinct from the campaign's violet beside it. Kept:
the look found fuchsia-900 on fuchsia-100 at about 9:1 and clearly apart from the violet. **Beat:**
amber (refusal and a lapsed certificate — the banner is neither), violet (the campaign: two meanings
in one tint on one mask), the traffic light's red (a refusal it is not). If the look rejects
fuchsia, the replacement is recorded here as „Revised during apply:".

### D4 — The banner blocks nothing

**Chosen:** a standing box at the top of the mask, above the verdict; the serve button, its
enablement and the Enter flow are untouched, and the lookup still leaves focus in the number field.
**Beat:** requiring „Gesehen" before „Ausgabe erfassen" — safer against serving on autopilot, but
friction on every lookup and a rule the system would have to re-check on recording (ADR-006); DF
declined it. The banner is a `role="status"` region, so a screen reader hears it on lookup without
focus moving.

Revised during apply: a live region that mounts already filled is not announced (two-axis review),
so the banner carries a visually hidden `role="status"` paragraph that mounts empty and takes the
heading a moment later; the visible box has no role. And „Gesehen" puts focus back in the number
field: the button leaves with the banner, and focus would otherwise fall to the page body.

### D5 — Only a person switches it off

**Chosen:** „Gesehen" at the counter, or the switch in either place. **Beat:** switching off on
serving or on ending a session — a hand-out recorded while the card was not ready would silently
drop the reminder, and the hand-out would gain a side effect on the household (spec: the reminder is
independent of serving).

### D6 — Allowed with an empty note; the banner keeps its title

**Chosen:** no refusal on an empty note; the banner reads „Bemerkung beachten" as ever, and the note
below reads „Keine Bemerkung hinterlegt.". Saving an empty note leaves the flag alone. **Beat:**
refusing to switch on without a note, or clearing the flag with the note — both proposed in
explore, both declined by DF for flexibility; a different title for the empty case (DF kept one
banner).

### D7 — Stored as `Customer.noteAttention Boolean @default(false)`

**Chosen:** a column on the customer row. It is not one of the derived values CLAUDE.md forbids
storing: it is a statement a person makes, computable from nothing, so it needs no „just store it"
argument. It moves with the household on a number change (US-30) like the note does, survives
archiving untouched, and is not copied into `HandoutReceipt` (ADR-021). **Beat:** a table of
switch-on events — history nobody asked for, and the audit log already keeps when it was switched.

### D8 — Its own use case, idempotent, audited as a pair

**Chosen:** `setNoteAttention(deps, { customerId, on })` in `src/application/customers/`, with
`CustomerRepository.setNoteAttention(id, on)`. It refuses an unknown or archived household
(`CustomerNotFound`, `CustomerArchived` — the existing stale-screen message); a blocked one is fine.
Asked for the state it already has, it writes nothing and appends no entry, so two screens pressing
„Gesehen" leave one entry. Otherwise it writes `customer.noteAttentionOn` or
`customer.noteAttentionOff`, `changedFields: ["noteAttention"]`, `why: ""`, never the note's text
(ADR-006). **Beat:** a field of `updateNotes` — every note edit would then have to restate the flag,
and a switch saved at once is a different decision from a text saved with a button, which is the
argument `updateNotes` already makes for being separate from `updateCustomerDetails`. **Beat:** one
event `noteAttentionChanged` — on and off are what the log reader asks („when was the note
seen?"), so the event name says it.

### D9 — The views carry it, the application decides when it shows

**Chosen:** `RegisteredCustomer.noteAttention`; the record view, the lookup view
(`noteAttention: boolean`) and `CounterRosterRow.noteAttention`. The lookup reports `false` for an
archived household, so the banner rule lives in `lookupCustomer`, not in the component. The roster
lists no archived households, so it passes the column through. **Beat:** the component checking
`status !== "ARCHIVED"` — a rule in `app/`.

Revised during apply: the lookup reports `null`, not `false`, for an archived household, so the
counter's switch is withheld off the same field as the banner — the first cut hid the switch with
a status check in the component (two-axis review). The roster's flag rides on the shared
`CustomerListRow`, so `/kunden` loads it and shows nothing: one boolean per row, the cost of the
roster reusing the list's rows rather than reading the register a second time.

### D10 — Placement on the two screens

**Record:** the switch beside „Bemerkung", in the note's section, saving at once like the campaign
field; not offered on an archived record (§8 — no hint beside it: the label says what it does).
**Counter:** the switch in the note's footer row next to „Bemerkung bearbeiten"; the banner first in
the mask, one line in the shape of `Notice`'s box (1px border, `rounded-lg`, `px-4`), the heading at
`text-base font-semibold`, the glyph at `size-5`; „Gesehen" an `outline` button at `size="sm"`
without a glyph — `Check` means „it happened" (§12) and would read as a verdict. **Roster:** the
glyph after the name inside the name cell, through an optional slot on `CustomerCells` so `/kunden`
stays as it is. Relies on §4, §5, §7, §8, §11, §12; departs from none.

Revised during apply: the banner's padding is `py-1.5 pr-1.5 pl-4` rather than `Notice`'s `px-4`,
so the `sm` button sits 6px inside the right edge and the box stays one line at the button's height
(the slimmer banner DF asked for on the mock-up). The record's switch stands below „Bemerkung
speichern" rather than beside an edit button: the record's note is an open field with its own save,
and the switch saves on its own.

### Audit

`customer.noteAttentionOn` and `customer.noteAttentionOff` (D8). No deliberate gap.

### Architecture record

- Chapter 8: the ER diagram's `Customer` entity gains `boolean noteAttention`.
- Chapter 5: the `CustomerRepository` row gains „the note's attention flag" among the field-group
  updates.
- Chapter 8's audit section: the list of state changes gains switching „Bei der Ausgabe beachten" on
  or off (added after the two-axis review).
- Chapter 12: a „Note attention" row beside „Note" (added during apply; `de.ts` uses the term).
- No ADR: nothing here is hard to reverse — one boolean column and its writers.

## Risks / Trade-offs

- [The flag stays on for months because nobody pressed „Gesehen"] → the roster mark makes stale
  flags visible every afternoon; the handout says to switch it off once acted on.
- [A one-off line stays in the note after „Gesehen"] → handout: delete it in the same moment (D1).
- [Staff serve on autopilot and miss the banner] → accepted by DF (D4); banner at the top, own
  accent, announced to screen readers.
- [Fuchsia beside the campaign's violet reads as one colour to some staff] → the words carry the
  meaning, never the tint alone; checked in the `playwright-cli` look and in real Safari (D3).

## Migration Plan

Pre-release (CLAUDE.md, Database migrations): add the column to `schema.prisma`, delete
`prisma/migrations/`, regenerate with `npx prisma migrate dev --name init`, then `npm run db:reset`.
Every existing household starts with the flag off. No rollback beyond reverting the PR.

Revised during apply: the column is folded into the `init` migration's `CREATE TABLE "Customer"`
in place, as US-47 did, rather than regenerated — regenerating drops the hand-written partial
indexes at its tail (`prisma/CLAUDE.md`). `prisma migrate diff` from the history to the schema
reports no difference, and the DDL `prisma migrate diff --from-empty` writes for the schema is
byte-identical to the migration up to its hand-written tail, so the history is what `migrate dev`
would have written. Pre-release re-confirmed by the developer on 2026-12-25.
