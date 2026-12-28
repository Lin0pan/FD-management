# Tasks

No infrastructure group: the columns, both unique indexes and `highestIndexByNumber()` exist.

## 1. Domain — which index can be chosen

- [x] 1.1 Test-first in `src/domain/card/cardNumber.test.ts`: `choosableCardIndexes` answers 1–99 for
      a slot without a card, 4–99 after `k3`, 99–99 after `k98` and 100–100 after `k99`;
      `assertChoosableCardIndex` accepts both limits and refuses one below, one above, 0 and a
      fraction with `CardIndexNotChoosable` carrying number, index and limits. Red, then implement in
      `cardNumber.ts` and `errors.ts`, with the code's tier `refusal` in `notice-tier.ts`, which does
      not compile without it (design D2, D7). The file header of `cardNumber.ts` no longer says the
      index counts the cards

## 2. Application — propose and register

- [x] 2.1 Refactor, a commit of its own: `RegistrationProposal.freeNumbers` becomes `freeSlots` with
      `number` only, through the form, `RegisterCustomerState` and `fresh-pool.ts`; the existing
      tests stay green with the new shape (design D4)
- [x] 2.2 Test-first in `customers.test.ts` (`proposeRegistration`): a slot nobody has held carries
      next index 1, one left by an archived household at `k3` carries 4; red, then add
      `nextCardIndex` from `highestIndexByNumber()` and `cards` to the deps
- [x] 2.3 Test-first in `customers.test.ts` (`registerCustomer`): a chosen 4 on a fresh slot issues
      `k4`, and `issueCard` then issues `k5`; no index given issues the next one; an index already
      issued on the slot, and 100, are refused with nothing written to register or log; a suggestion
      gone stale is refused rather than replaced; the entry's `why` is `cardNumber=33k4` for a chosen
      index and empty for the suggested one. Red, then implement (design D3, D8)
- [x] 2.4 Test in `waiting-list.test.ts`: a promotion with a chosen index issues that card, and one
      refused for its index leaves the entry waiting. Extend the `@throws` lists of both use cases.
      Gates green: `npm run lint && npm run typecheck && npm run test:coverage && npm run build`

## 3. App — the field on both registration screens

- [x] 3.1 `registration-input.ts` reads `cardIndex`, test-first in `registration-input.test.ts`: blank
      is „Pflichtfeld.", `k4` is „Bitte nur die Zahl nach dem k eingeben.", `CardIndexNotChoosable`
      marks `cardIndex` with both forms of the sentence. Strings in `src/i18n/de.ts`; both actions
      pass the index on; `freshPoolAfterRefusal` re-reads for the new error (design D7)
- [x] 3.2 The field in `registration-form.tsx` (design D5, D6; `ui_styling_guide.md` §3, §7, §8, §9).
      Verified by 3.3
- [x] 3.3 Playwright, in `tests/e2e/card-number.spec.ts` on numbers no other spec uses
      (`tests/e2e/CLAUDE.md`): register with `k4` on a fresh number, see it on the record, replace it
      as lost and read `k5`; a typed index returns to the suggestion after another number and after
      the other group; it survives a refusal for another field; an index already issued and 100 are
      refused with the field marked and nothing saved; a number registered and archived meanwhile is
      refused and the field then shows the new suggestion. In `waiting-list.spec.ts`: a promotion with
      a chosen index. Green on `npm run test:e2e` and `npm run test:e2e:webkit`, on a fresh build with
      no other Next server running
- [x] 3.4 Look with `playwright-cli` against `npm run start`, on both screens at 1280px and 390px: the
      snapshot reads the field as „Kartennummer" with its prefix as description; prefix, input and the
      select above line up, also with a three-digit number and with the field marked; a full register
      shows it disabled and empty. Findings fixed before the commit. One look in real Safari is owed
      before merge

## 4. Docs

- [x] 4.1 `docs/handout/betriebsanleitung.md`: a section „Bestehende Karten übernehmen" — type the
      index from the paper card, tick „Karte ist bereits gedruckt", or make up for it under „Karten
      drucken"; compare the paper card with the screen at the household's first visit, since the
      software does not report a higher card; too low: reissue until it matches and tick the last one;
      too high: give out a new card. Read through against the finished screens
- [x] 4.2 Chapters 6 (scenario 2), 9 (smaller decisions) and 12 („Card number") through the `arc42`
      skill, as the design names them; `arc42.py check` passes

## 5. The field as a drop-down (design D6, revised)

- [x] 5.1 `FreeSlot` carries `cardIndexes`, test-first in `customers.test.ts`; a commit of its own
- [x] 5.2 The drop-down beside „Kundennummer" in `registration-form.tsx`, the schema and `de.ts`; the
      specs of 3.3 follow it: the list starts above every card issued and ends at `k99`. Green on both
      engines
- [x] 5.3 Look with `playwright-cli` at 1280px and 390px, also with the field marked
- [x] 5.4 The handout section and chapter 9's row say „choose" where they said „type"

## Workflow follow-up

- Two-axis review of the branch; each agreed fix its own commit.
- Archive as the last commit of the same PR, the ADDED requirements placed after „A card number is
  never issued twice". Then `npx openspec validate --all --strict`.
