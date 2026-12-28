# Tasks

No infrastructure group: the column, its adapter and its write exist since US-51.

## 1. Domain — one rule for the mark

- [x] 1.1 Test-first in `src/domain/customer/customer.test.ts`: `noteAttentionOf` answers the flag for
      an active and for a blocked household, on and off, and `null` for an archived one whose flag is
      on; red, then implement in `customer.ts` (design D3)

## 2. Application — list, record and lookup answer through it

- [x] 2.1 Refactor `lookup-customer.ts` onto `noteAttentionOf`, a commit of its own; its existing
      tests stay green unchanged
- [x] 2.2 Test-first in `list-customers.test.ts`: a marked active and a marked blocked household's
      rows carry the mark, an archived one listed with `includeArchived` does not; the archived case
      is the red one. Implement in `toRow` and correct the doc comment on
      `CustomerListRow.noteAttention`
- [x] 2.3 Test-first in `customers.test.ts` (`readCustomer`): the view's `noteAttention` is `true` for
      a marked blocked household and `null` for a marked archived one; then implement in
      `read-customer.ts`. Gates green:
      `npm run lint && npm run typecheck && npm run test:coverage && npm run build`

## 3. App — the list and the record

- [x] 3.1 `src/app/kunden/page.tsx`: fill `CustomerCells`' `mark` as `session-households.tsx` does;
      correct the slot's comment in `customer-cells.tsx`, which says `/kunden` has none, and the
      „roster's mark" comment in `note-attention.tsx` (design D1). `setNoteAttentionAction` also
      revalidates `/kunden` (design D8). Verified by 3.3
- [x] 3.2 `NOTE_ATTENTION_EDGE` in `src/app/accents.ts` with its row in `ui_styling_guide.md` §5; the
      record's „Bemerkung" `Section` takes the edge and the glyph beside its `h2` while
      `view.noteAttention` is `true` (design D6, D7); §12's `MessageSquareWarning` row names the
      three places. No new string: the glyph's label is the banner's `de.ts` key. Verified by 3.3
- [x] 3.3 Playwright, in `tests/e2e/note-attention.spec.ts` with its band 381–387: with no session
      running, `/kunden` marks the switched-on household and not the switched-off one; a blocked one
      is marked; the archived one is listed unmarked with „Archivierte Haushalte anzeigen"; in the
      record, switching on and off adds and removes glyph and edge in the same page load; after
      switching off, the list reached through the navigation no longer marks it; the archived record
      shows neither. In `customer-list.spec.ts`, beside the existing width tests: a marked row with a
      long name keeps the table within `BELOW_BREAKPOINT`, the name truncated and the glyph whole.
      Green on `npm run test:e2e` and `npm run test:e2e:webkit`, on a fresh build with no other Next
      server running
- [x] 3.4 Look with `playwright-cli` against `npm run start`, beside the mock-up: the snapshot reads
      the heading as „Bemerkung" and the glyph as „Bemerkung beachten"; screenshots of the list at
      1280px and 1100px and of the record at 1280px and 390px, with the campaign checkbox on the
      page; the edge reaches 3:1 against card and page and is distinct from the violet. Findings
      fixed before the commit. One look in real Safari is owed before merge

## 4. Docs

- [ ] 4.1 `docs/handout/betriebsanleitung.md`, „Bemerkung beachten": the sign also stands in the list
      under **Kunden verwalten**, at any time, and in the record the note is framed in the same
      colour; read through against the finished screens
- [ ] 4.2 `docs/architecture/12-glossary.md`, „Note attention": the customer list marks the household
      and the record's note stands out, through the `arc42` skill; `arc42.py check` passes

## Workflow follow-up

- Two-axis review of the branch; each agreed fix its own commit.
- Archive as the last commit of the same PR, each ADDED requirement placed beside the one it extends:
  after „The latest hand-out column" and after „Marking the note for the hand-out". Then
  `npx openspec validate --all --strict`.
