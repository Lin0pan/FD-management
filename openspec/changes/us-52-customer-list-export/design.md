# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `listCustomers(deps, {})` already returns every value the file needs, in the right order and with
  archived households left out. It throws `NoSettingsInForce` when nothing can be priced.
- The rows on „Übersichten" are `ListLink`s, keyed by the figures of `readOverviews`.
- Mock-up, approved 2026-12-26: https://claude.ai/artifact/TvPvyhwzES3gykXTbSyt1x, artboard A.
- `write-excel-file` 4.1.23 was tried outside the repo with 240 made-up households: about 10 KB,
  under 20 ms. The trial also showed two traps, dealt with in D5 and D6.

## Goals / Non-Goals

**Goals:** the file and the screen cannot disagree about a household; the library is known to one
file, so it can be replaced.

**Non-Goals:** a general export mechanism. A second export may justify one; this one does not.

## Decisions

**D1 — The file is a rendering of `listCustomers`, not a use case of its own.** The route calls
`listCustomers(deps, {})` and lays the rows out, as the page at `/kunden` does. _Instead of_ an
`exportCustomerList` use case and a spreadsheet port: the use case would only pass the rows through,
and the port would carry German headings into the application layer. No layer rule is touched:
building the bytes reads no database, file or clock.

**D2 — `write-excel-file`, major 4, imported in one module.** _Instead of_ `exceljs` (no stable
release since October 2023), `xlsx` (the npm version is stuck at one with known vulnerabilities),
`hucre` (nine months old) and CSV (German Excel guesses separators, encoding and types). It has a
single maintainer; the one-module rule is the answer to that. **No ADR**: replacing it means
rewriting one file, so the choice is not hard to reverse.

**D3 — A plain link to a GET route, `/uebersichten/kundenliste`.** The export changes nothing, so GET
is the honest method, and it works without client code. The backup is a POST because it records
something. It is an `<a>`, not a `next/link`, which would prefetch the file. The response carries
`Content-Disposition: attachment` and `Cache-Control: no-store`. _Instead of_ the `<button>` in the
mock-up, which would need a client component; the look is the same.

**D4 — No audit entry.** Decided by the developer in explore: nothing in the register changes, and
the data can be taken out by other means anyway. It is therefore not a further „deliberate gap" in
the audit rules, which are about state changes.

**D5 — The sheet is built as rows of cells, header first.** Given objects and column definitions, the
library writes no header row when there are no objects. Building the rows ourselves keeps the header
in an empty register.

**D6 — Both dates are cut to the day the screen shows.** `lastHandoutAt` is an instant, and written
as it is it puts a time of day into the cell, which breaks filtering by day. It goes through
`startOfUtcDay`, the same UTC reading `germanDate` gives the list, so file and screen name one day.

**D7 — The file's own day is the Berlin day,** `berlinDayKey(clock.now())`, because it names when
someone made the file. The clock is the injected one.

**D8 — Split columns get headings of their own.** „Nachname", „Vorname", „Erwachsene", „Kinder" and
„Nachweisstatus" are new keys under `customerList.export`; the others reuse `customerList.table`, and
the words for group, status and certificate state reuse the list's own keys. Prices are written as
`priceCents / 100` at the cell, the only place cents become a decimal; nothing is calculated with it.

**D9 — `readCurrentSettings` decides whether the download is offered.** The page calls it and treats
`NoSettingsInForce` as the other pages do, showing `settings.errors.noSettings` and the link. The
other rows need no settings and stay. If settings vanish between page and click, the route redirects
to `/uebersichten`, which then says so.

**D10 — The row, variant A of the mock-up.** Last under „Kunden", in `ListLink`'s surface, with a
20 px `Download` icon where the others have their count. _Instead of_ a „Herunterladen" section or a
button beside the heading. A count was tried and dropped: „238 Kundenliste" reads as 238 lists. Styling
guide §4 (a `ListLink` opens a list, so this is not one), §8 (no hint) and §12, whose registry gains
`Download` („saves a file to this computer"). The shared surface becomes one exported class string.

**D11 — Plain styling.** Bold frozen header, filter buttons, column widths, landscape. No coloured
cells: the words already say it, and a colour would not follow an edit.

**Architecture record.** Chapter 1 (goal 3) and chapter 10 (Q5) say customer data stays on DF's
machine; both gain that DF may take a file out by hand, as they already can with a backup. Chapter 3
gains a neighbour row for the file. Chapter 5 gains the route. No new term for chapter 12, no change to
chapter 8's audit section.

## Risks / Trade-offs

- [DF edit the file and it becomes a second register] → No import; the date is in the file name and
  the sheet name; the handout says changes in it are not taken over.
- [The file holds names in plain text and is easily passed on] → It holds only what the list shows;
  the handout says to delete it when it is no longer needed.
- [Next's bundler trips over the library's Node streams] → Checked first (task 1.1). If it fails, the
  package goes into `serverExternalPackages`.
- [The library is abandoned or breaks its API again, as in 3.0 and 4.0] → One module imports it, and
  its tests read the finished file, so they hold for a replacement too.
- [Excel and Numbers show the file differently] → CI cannot see that. One look on the Mac, task 3.5.
