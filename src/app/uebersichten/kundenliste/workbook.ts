/**
 * The customer list as an Excel file (US-52). The only module that knows `write-excel-file`, so
 * replacing the library is rewriting this file.
 */

import writeExcelFile, { type CellObject, type Row } from "write-excel-file/node";
import type { CustomerListRow } from "@/application/customers/list-customers";
import { startOfUtcDay } from "@/domain/calendarDay";
import { de } from "@/i18n/de";

const EUROS = '#,##0.00 "€"';
const DAY = "dd.mm.yyyy";

interface SheetColumn {
  readonly heading: string;
  /** In characters, wide enough for the heading beside its filter button. */
  readonly width: number;
  readonly cell: (row: CustomerListRow) => CellObject | null;
}

function text(value: string): CellObject {
  return { value, type: String };
}

function count(value: number): CellObject {
  return { value, type: Number };
}

/** Cut to the day: an instant would put a time into the cell, and no filter by day would match. */
function day(value: Date): CellObject {
  return { value: startOfUtcDay(value), type: Date, format: DAY };
}

const table = de.customerList.table;
const words = de.customerList.export;

const COLUMNS: ReadonlyArray<SheetColumn> = [
  { heading: table.customerNumber, width: 8, cell: (row) => count(row.customerNumber) },
  { heading: words.lastName, width: 24, cell: (row) => text(row.lastName) },
  { heading: words.firstName, width: 20, cell: (row) => text(row.firstName) },
  { heading: table.cardNumber, width: 10, cell: (row) => text(row.cardNumber) },
  { heading: table.group, width: 11, cell: (row) => text(de.customers.groups[row.group]) },
  { heading: table.status, width: 11, cell: (row) => text(de.customers.status[row.status]) },
  { heading: words.grownUps, width: 14, cell: (row) => count(row.grownUps) },
  { heading: words.children, width: 10, cell: (row) => count(row.children) },
  {
    heading: table.price,
    width: 11,
    // Cents become a decimal here and nowhere else: Excel can only sum a number (US-52, D8).
    cell: (row) => ({ value: row.priceCents / 100, type: Number, format: EUROS }),
  },
  { heading: table.certificate, width: 16, cell: (row) => day(row.certificateValidUntil) },
  {
    heading: words.certificateState,
    width: 18,
    cell: (row) => text(de.customerList.certificateStates[row.certificateState]),
  },
  {
    heading: table.lastHandout,
    width: 18,
    cell: (row) => (row.lastHandoutAt === null ? null : day(row.lastHandoutAt)),
  },
];

/** `madeOn` is the day as `JJJJ-MM-TT`. */
export async function customerListWorkbook(
  rows: ReadonlyArray<CustomerListRow>,
  madeOn: string,
): Promise<Uint8Array> {
  // Rows of cells rather than objects and columns: given no objects, the library drops the header.
  const header: Row = COLUMNS.map(({ heading }) => ({
    value: heading,
    type: String,
    fontWeight: "bold",
  }));
  const body: Row[] = rows.map((row) => COLUMNS.map(({ cell }) => cell(row)));
  return writeExcelFile([header, ...body], {
    sheet: words.sheetName(madeOn),
    columns: COLUMNS.map(({ width }) => ({ width })),
    stickyRowsCount: 1,
    // Spelled out: `true` reads the column count off an object schema, which plain rows have not.
    autoFilter: {
      from: { row: 1, column: 1 },
      to: { row: rows.length + 1, column: COLUMNS.length },
    },
    orientation: "landscape",
  }).toBuffer();
}
