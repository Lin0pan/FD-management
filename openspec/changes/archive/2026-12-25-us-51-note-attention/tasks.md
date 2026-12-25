# Tasks

No domain group: the flag is a boolean a person sets, with no rule to derive or validate (design
D7); its one rule — no write and no entry for the state it already has — is the use case's (D8).

## 1. Application — `setNoteAttention` and the views that carry it

- [x] 1.1 Test-first in `src/application/customers/maintain-customer.test.ts` against the
      hand-written fake `CustomerRepository` (gaining `setNoteAttention` and a `noteAttention` on its
      rows): switching on writes `customer.noteAttentionOn`, off writes `customer.noteAttentionOff`,
      each with `changedFields: ["noteAttention"]`, `why: ""` and the clock's time; the state it
      already has writes nothing and appends nothing; an empty note is no refusal; a blocked
      household is switched; an archived one throws `CustomerArchived`, an unknown id
      `CustomerNotFound`, and neither appends an entry — red before green
- [x] 1.2 Implement `src/application/customers/set-note-attention.ts`, the port method
      `CustomerRepository.setNoteAttention(id, on)` in `ports.ts` (documented once, there) and
      `RegisteredCustomer.noteAttention` in `src/domain/customer/customer.ts`; tests 1.1 green
- [x] 1.3 Test-first in `lookup-customer.test.ts`: the view's `noteAttention` is `true` for a marked
      active or blocked household and `false` for a marked archived one; then implement (design D9)
- [x] 1.4 Test-first in the roster's tests: a marked household's `CounterRosterRow.noteAttention` is
      `true`, an unmarked one's `false`; then implement in `read-counter-roster.ts` (through the
      list rows it builds on) and carry the flag in `read-customer.ts`'s view. Gates green:
      `npm run lint && npm run typecheck && npm run test:coverage && npm run build`, 100 % kept

## 2. Infrastructure — the column and the adapter

- [x] 2.1 `prisma/schema.prisma`: `Customer.noteAttention Boolean @default(false)` with a one-line
      doc comment citing US-51; fold the column into the `init` migration in place (pre-release;
      revised during apply — regenerating drops the hand-written tail, design Migration Plan),
      check it against `prisma migrate diff`, `npm run db:reset`; `schema.test.ts` still green
- [x] 2.2 `customer-repository.ts`: map the column onto `RegisteredCustomer`, implement
      `setNoteAttention`; integration test in `customer-repository.test.ts` against a throwaway
      SQLite file: a new customer reads `false`, the write round-trips both ways, and a number
      change (US-30) keeps it
- [x] 2.3 Wide-change sweep: `npm run typecheck 2>&1 | grep -oE "^[^(]+\.tsx?" | sort -u` (not
      filtered on `^src/`, so `prisma/demo-seed.ts` and `tests/` show up), fix every fake and
      fixture that builds a `RegisteredCustomer`; unit suite green

## 3. App — the switch, the banner and the roster mark

- [x] 3.1 Strings in `src/i18n/de.ts`: „Bei der Ausgabe beachten", „Bemerkung beachten", „Gesehen",
      reusing „Keine Bemerkung hinterlegt." and the archived stale-screen message; no German
      literal in a component
- [x] 3.2 `src/app/accents.ts`: `NOTE_ATTENTION_ACCENT` (design D3) with its one-line reason, and
      its row in `docs/guideline/ui_styling_guide.md` §5; `MessageSquareWarning` registered in §12
      (design D2)
- [x] 3.3 A server action `setNoteAttentionAction` in `src/app/kunden/[id]/actions.ts` (Zod →
      `setNoteAttention` → revalidate), used by both screens so they cannot disagree; the switch
      in the record beside „Bemerkung", saving at once, absent on an archived record, a refused
      change showing the stored state again with the archived message (design D10, §8)
- [x] 3.4 Counter (`src/app/ausgabe/`): the banner first in the mask while `noteAttention` is on —
      accent, `aria-hidden` glyph, „Bemerkung beachten" and no note text, „Gesehen" without a
      glyph, `role="status"`, focus left in the number field; the switch in the note's
      footer row beside „Bemerkung bearbeiten"; the serve button and its enablement untouched
      (design D4, D10)
- [x] 3.5 Roster: an optional mark slot on `CustomerCells` (`src/app/kunden/customer-cells.tsx`),
      filled in `session-households.tsx` with the glyph and an `aria-label` off the banner's
      `de.ts` key; `/kunden` unchanged
- [x] 3.6 Playwright, new `tests/e2e/note-attention.spec.ts` on the shared register with a band of
      its own, 381–387 (revised during apply: the flag is per household, so nothing global needs the
      isolated register, `tests/e2e/registers.ts`): off for a new household; switched on in the record →
      the counter's banner, which does not contain the note's text; switched on with an empty
      note → the same banner; „Gesehen" removes the banner **and** the roster mark in the same
      page load, the note stays; serving with the banner up records as ever and the banner returns
      on the next lookup; switched on at the counter → banner at once without navigating, record
      shows it on; a blocked household shows the banner beside „Gesperrt"; an archived one shows
      none; the audit log holds one on and one off entry without note text. Green on
      `npm run test:e2e` and `npm run test:e2e:webkit`, every running Next server stopped first
- [x] 3.7 Look with `playwright-cli` against `npm run start`: accessibility snapshot names the
      switch, the banner's status region and the roster mark; screenshots of the mask at 390 px and
      at the counter's target width with a long note and with the campaign checkbox beside it;
      accent contrast 7:1 and distinct from the violet — if not, revise D3 in design.md as
      „Revised during apply:"; findings fixed before the commit. One look in real Safari is owed
      before merge (CLAUDE.md, Testing)

## 4. Docs

- [x] 4.1 `docs/handout/betriebsanleitung.md`: in the counter section, the banner at the top and
      „Gesehen"; in the record section, „Bei der Ausgabe beachten" — e.g. after printing a new card
      — and to delete a one-off line from the note once it is done
- [x] 4.2 arc42 via the `arc42` skill: chapter 8's ER diagram gains `boolean noteAttention` on
      `Customer`; chapter 5's `CustomerRepository` row gains the flag; `arc42.py check` passes

## Workflow follow-up

- `/two-axis-review` of the branch; fix what the developer agrees with, each fix its own commit.
- Archive the change as the last commit of the same PR („Sync now"), check `git diff openspec/specs/`,
  then `npx openspec validate --all --strict`.
- Open the PR with auto-merge. This is the third OpenSpec change to archive, so the schema-fork
  review is due.
