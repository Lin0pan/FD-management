# Tasks

No domain, application or infrastructure group: `listCustomers`, `readCurrentSettings` and
`berlinDayKey` exist and are unchanged (design D1). No schema change, so no migration.

## 1. The library

- [x] 1.1 Add `write-excel-file` `^4.1.23`. With a throwaway route that returns a two-row file, check
      that `npm run build` passes and `npm run start` serves a file `unzip -t` accepts; add
      `serverExternalPackages` only if it does not. Remove the route. `npm audit` shows nothing new.
      Commit as `chore(deps): …`

## 2. The file

- [x] 2.1 `src/i18n/de.ts`: `customerList.export` with the five new headings, the row's label
      „Kundenliste als Excel-Datei herunterladen", and the file and sheet names as functions of the
      day; everything else reuses the list's keys (design D8). `npm run typecheck` is green
- [x] 2.2 Tests first in `src/app/uebersichten/kundenliste/workbook.test.ts`, reading the finished
      bytes back with a small `zlib` reader (`unzip` is missing on Windows), with synthetic rows: the twelve headings in order; a price of
      350 cents is the number 3.5 with a euro format; a hand-out at 23:30 UTC gives a whole-day
      serial of the day `germanDate` prints; never served gives no value; a name starting with `=` is
      text and no formula; no rows still gives the header; the sheet name carries the day; header
      frozen, filter range over all columns, landscape. Red before 2.3
- [x] 2.3 `src/app/uebersichten/kundenliste/workbook.ts`: rows and day in, bytes out, the only module
      importing the library (design D2, D5, D6, D11). 2.2 is green

## 3. The screen

- [x] 3.1 `overviewDeps` gains what `listCustomers` and `readCurrentSettings` need, and its comment
      still says it only reads. `route.ts` beside the workbook: GET, `listCustomers(deps, {})`, the
      Berlin day off the clock, the headers of design D3, a redirect to `/uebersichten` on
      `NoSettingsInForce`. Verified by 3.3
- [x] 3.2 The row on `/uebersichten` as in the mock-up: an `<a>` with the `Download` icon
      `aria-hidden`, sharing `ListLink`'s surface; without settings, the message and link instead
      (design D9, D10). In the same commit, styling guide §12's registry gains `Download` and §4 says
      why this row is no `ListLink`
- [x] 3.3 Playwright in `tests/e2e/overviews.spec.ts` (it owns a register): with an active, a blocked
      and an archived household, clicking the row downloads `Kundenliste-<today>.xlsx`, the file holds
      the first two in number order and not the third, the page is still „Übersichten", and the audit
      log has no new entry. Without settings in force, the message and link stand in the row's place
      and the other rows remain. Green on `npm run test:e2e` and `npm run test:e2e:webkit`, against a
      fresh build, servers stopped first
- [x] 3.4 Look with `playwright-cli` against `npm run start`: the snapshot names the row by its label
      alone; screenshots at 390 px and at the target width match artboard A. Findings fixed before
      the commit
- [x] 3.5 Ask the developer to open a file made from `npm run db:demo` data in Excel or Numbers on the
      Mac, downloaded with Safari: columns wide enough, `3,50 €`, `TT.MM.JJJJ`, filter buttons,
      frozen header.
      Answer, 2026-12-26: the developer opened the demo file („looks perfect") and then used the row
      in Safari itself: good

## 4. Docs

- [x] 4.1 arc42 as design „Architecture record" names it: chapters 1, 3, 5 and 10. `arc42.py check`
      passes
- [x] 4.2 `docs/handout/betriebsanleitung.md`, „Übersichten": how to download the list, that it is a
      copy whose changes are not taken over, and to delete it when it is no longer needed

## Workflow follow-up

- `/two-axis-review` of the branch (runs as the lifecycle action after apply); fix what the
  developer agrees with, each fix a commit of its own.
- Archive the change as the last commit of the same PR, and add the Excel file to the Purpose of
  `customer-list`; then `npx openspec validate --all --strict`.
