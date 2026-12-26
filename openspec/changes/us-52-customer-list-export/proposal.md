# Proposal

## Why

DF want the customer list as an Excel file, for example to hand it to someone or to print it for a
day the software is not available. Today the list exists only on the screen.

## What Changes

Today „Kunden verwalten" shows the register as a table, and „Übersichten" shows one row per list,
each with its count and a link that opens it. Nothing but the backup can be taken out of the
software as a file, and the backup is not readable by a person.

- „Übersichten" gains a last row under „Kunden": „Kundenliste als Excel-Datei herunterladen". It
  carries a download icon and, unlike the rows above it, no count and no arrow.
- Clicking it downloads `Kundenliste-<JJJJ-MM-TT>.xlsx`, named after the day it was made.
- The file holds what the customer list shows when nobody has filtered it: active and blocked
  households in customer-number order, every column of the list. The three columns that hold two
  facts on screen (name, household, certificate) are split into two each, so DF can sort and sum.
- Prices are amounts in euros, dates are dates and counts are numbers, not text. The header row is
  bold, stays visible while scrolling and carries filter buttons; the page is set to landscape.
- While no settings are in force, the row is replaced by the message „Kunden verwalten" already
  shows, because no household can be priced.

Affected: the office, who use „Übersichten". The counter sees no change.

**Non-goals**

- No export of a filtered list, and no export button on „Kunden verwalten".
- No choice of columns, and nothing the list does not show: no address, birthdates, notes or
  reminder count.
- No archived households.
- No import: the file is a copy, and a change made in it does not reach the register.
- No PDF, print view or scheduled export, and no colours for states: the words carry them.
- No audit entry. The export changes nothing, and DF decided it needs no record.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `customer-list`: new requirements for what the Excel file holds, how its values are typed, how it
  is laid out and what it is called.
- `overviews-and-navigation`: a new requirement for the download row on „Übersichten", and what
  stands there while no settings are in force.

`audit-log` was checked and does not change: it logs changes to the register, and this is a read.

## Impact

- **Code**: `src/app/uebersichten/` (the page, its composition root, a route handler and the module
  that builds the file) and `src/i18n/de.ts`. No domain, use case, port or schema change.
- **Dependency**: `write-excel-file` 4.x (MIT), used on the server only. With its own dependencies it
  is 39 packages and about 16 MB on disk, and adds nothing to what the browser loads.
- **Docs**: arc42 chapters 1, 3, 5 and 10, the styling guide §4 and §12, and the handout.
