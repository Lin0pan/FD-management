# Tasks

No infrastructure group: no port, adapter or schema change (design, Goals), so no migration either.

## 0. Before anything

- [x] 0.1 Run `tests/e2e/card.spec.ts`, `eggs.spec.ts` and `age-13.spec.ts` on both engines against
      a fresh `npm run build`, every Next server stopped first, and note which are green — so it is a
      fact, not a guess, which of them this change turns red

## 1. Domain — one rule for „due for a replacement"

- [x] 1.1 Test-first in `src/domain/card/staleCard.test.ts`: `dueForReissue(status, onCard, today)`
      returns the reason for an `ACTIVE` household whose counts differ, and `null` for one whose
      counts match, for a `BLOCKED` one and for an `ARCHIVED` one whose counts differ — one named
      test per rule, red before green (design D3)
- [x] 1.2 Refactor `listCardsDueForReissue` onto `dueForReissue`, its existing tests untouched and
      green; committed on its own as `refactor(application): …`

## 2. Application — `readCard` returns the digital card

- [x] 2.1 Test-first in `customers.test.ts` (`describe("readCard")`) against the hand-written fakes:
      the view carries the current card's counts at issue, not today's; `changed` is `null` while
      they match, and `{ reason, countsToday }` after a 13th birthday (`AGE_13`) and after a member
      was added (`HOUSEHOLD_CHANGE`); `null` for a blocked household whose counts differ; the group
      is the card's own slot's; the view carries no price. Check the `readCard` cases in
      `change-customer-number.test.ts` still hold (design D1, D4, D6)
- [x] 2.2 Implement in `read-card.ts`: `CardView.countsOnCard` and `CardView.changed` in place of
      `composition` and `allowance`; `describeAllowance` and `ReadCardDeps.settings` removed;
      `groupOf(current.customerNumber)`; `@throws` gains what `composition` throws (design D2).
      Gates green: `npm run lint && npm run typecheck && npm run test:coverage && npm run build`

## 3. App — the card view

- [ ] 3.1 `src/i18n/de.ts`: `customers.cardView.changed(counts)` — „Der Haushalt hat sich seit
      dieser Karte geändert — heute <counts>." — reusing `customers.derived.countsValue` and
      `cardsDue.heading` for the link; no German literal in the page
- [ ] 3.2 `src/app/kunden/[id]/karte/page.tsx`: the price tile goes; the counts read `countsOnCard`;
      below the `customer-card` section, a `<p data-testid="card-changed">` with the line and a
      `next/link` to `/karten-neuausstellung`, rendered only while `view.changed` is not `null`
      (design D5); styling guide §5, §7, §8, §12 — no tint, no `Notice`, no icon
- [ ] 3.3 Playwright in `tests/e2e/age-13.spec.ts`: before the birthday the card view shows the
      counts at issue and no line; after it, the same counts and the line naming „Erwachsene: 2,
      Kinder: 1", whose link leads to „Karten neu ausstellen"; after the reissue, today's counts and
      no line. In `tests/e2e/card.spec.ts`: a baby added in the record after registration leaves the
      card view's counts alone and brings the line with one child more; no `price` on the card
      view. Customer numbers from a band of the spec's own (`tests/e2e/CLAUDE.md`). Green on
      `npm run test:e2e` and `npm run test:e2e:webkit`, against a fresh build, servers stopped first
- [ ] 3.4 Look with `playwright-cli` against `npm run start`: the accessibility snapshot shows the
      line outside the card's region and names the link „Karten neu ausstellen"; screenshots at
      390 px and at the target width, with and without the line; findings fixed before the commit

## 4. Docs

- [ ] 4.1 `docs/handout/betriebsanleitung.md`, „Karten drucken": one sentence — the Kartenansicht
      shows the card as it was issued; if the household has changed since, it says so, and the new
      card is issued under „Karten neu ausstellen"
- [ ] 4.2 Remove the `CardView.composition` comment with its field; `arc42.py check` passes (no
      chapter changes, design „Architecture record")

## Workflow follow-up

- `/two-axis-review` of the branch (runs as the lifecycle action after apply); fix what the
  developer agrees with, each fix a commit of its own.
- Archive the change as the last commit of the same PR — the sync removes the baseline TODO from
  „The card view" — then `npx openspec validate --all --strict`.
- Open the PR with auto-merge; note in `local_only/openspec-migration/plan.md` where the process
  rubbed, and that US-50 was the second OpenSpec change.
