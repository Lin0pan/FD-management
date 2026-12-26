import { describe, expect, it } from "vitest";
import type { CustomerListRow } from "@/application/customers/list-customers";
import { germanDate } from "@/i18n/format";
import { readXlsx, type ReadSheet } from "./test-support";
import { customerListWorkbook } from "./workbook";

const ROW: CustomerListRow = {
  customerId: 1,
  customerNumber: 37,
  firstName: "Anna",
  lastName: "Müller",
  group: "RED",
  status: "ACTIVE",
  grownUps: 2,
  children: 3,
  priceCents: 350,
  certificateValidUntil: new Date("2026-12-25T00:00:00.000Z"),
  certificateState: "EXPIRED",
  reminderCount: 2,
  cardNumber: "37k2",
  lastHandoutAt: new Date("2026-12-03T14:12:00.000Z"),
  noteAttention: true,
};

async function sheetOf(...rows: ReadonlyArray<CustomerListRow>): Promise<ReadSheet> {
  return readXlsx(await customerListWorkbook(rows, "2026-12-26"));
}

/** A cell's day number as a date: Excel counts days from 30 December 1899. */
function dayOf(serial: string | number): Date {
  return new Date(Date.UTC(1899, 11, 30) + Number(serial) * 24 * 60 * 60 * 1000);
}

describe("customerListWorkbook", () => {
  it("heads the columns in the agreed order", async () => {
    const [head] = (await sheetOf(ROW)).rows;
    expect(Object.values(head).map((cell) => cell.value)).toEqual([
      "Nr.",
      "Nachname",
      "Vorname",
      "Karte",
      "Gruppe",
      "Status",
      "Erwachsene",
      "Kinder",
      "Preis",
      "Nachweis bis",
      "Nachweisstatus",
      "Letzte Ausgabe",
    ]);
  });

  it("writes a household in the list's own words, one fact per cell", async () => {
    const [, row] = (await sheetOf(ROW)).rows;
    const values = Object.fromEntries(Object.entries(row).map(([key, cell]) => [key, cell.value]));
    expect(values).toMatchObject({
      A: 37,
      B: "Müller",
      C: "Anna",
      D: "37k2",
      E: "Rot",
      F: "aktiv",
      G: 2,
      H: 3,
      K: "abgelaufen",
    });
  });

  it("writes the price as an amount in euros, not as text or cents", async () => {
    const [, row] = (await sheetOf(ROW)).rows;
    expect(row.I).toMatchObject({ value: 3.5, format: '#,##0.00 "€"' });
  });

  it("writes the certificate's end as a date", async () => {
    const [, row] = (await sheetOf(ROW)).rows;
    expect(dayOf(row.J.value)).toEqual(ROW.certificateValidUntil);
    expect(row.J.format).toBe("dd.mm.yyyy");
  });

  it.each(["2026-12-03T00:10:00.000Z", "2026-12-03T14:12:00.000Z", "2026-12-03T23:30:00.000Z"])(
    "writes the hand-out at %s as the bare day the list shows",
    async (instant) => {
      const lastHandoutAt = new Date(instant);
      const [, row] = (await sheetOf({ ...ROW, lastHandoutAt })).rows;
      expect(Number.isInteger(row.L.value)).toBe(true);
      expect(germanDate(dayOf(row.L.value))).toBe(germanDate(lastHandoutAt));
      expect(row.L.format).toBe("dd.mm.yyyy");
    },
  );

  it("leaves the latest hand-out empty for a household never served", async () => {
    const [, row] = (await sheetOf({ ...ROW, lastHandoutAt: null })).rows;
    expect(row).not.toHaveProperty("L");
  });

  it("writes a name that looks like a formula as text", async () => {
    const [, row] = (await sheetOf({ ...ROW, lastName: "=1+1" })).rows;
    expect(row.B).toMatchObject({ value: "=1+1", formula: false });
  });

  it("keeps the rows in the order they came in", async () => {
    const { rows } = await sheetOf({ ...ROW, customerNumber: 3 }, { ...ROW, customerNumber: 12 });
    expect(rows.slice(1).map((row) => row.A.value)).toEqual([3, 12]);
  });

  it("still heads the columns when no household is registered", async () => {
    const { rows } = await sheetOf();
    expect(rows).toHaveLength(1);
    expect(rows[0].A.value).toBe("Nr.");
  });

  it("names the sheet after the day it was made", async () => {
    expect((await sheetOf(ROW)).name).toBe("Kundenliste 2026-12-26");
  });

  it("sets the header, and only the header, in bold", async () => {
    const [head, row] = (await sheetOf(ROW)).rows;
    expect(Object.values(head).every((cell) => cell.bold)).toBe(true);
    expect(Object.values(row).some((cell) => cell.bold)).toBe(false);
  });

  it("holds nothing beyond the headed columns, such as the reminder count or the note's flag", async () => {
    const [head, row] = (await sheetOf(ROW)).rows;
    expect(Object.keys(row)).toEqual(Object.keys(head));
  });

  it("freezes the header, filters every column and prints landscape", async () => {
    const { xml } = await sheetOf(ROW);
    expect(xml).toMatch(/<pane [^>]*ySplit="1"[^>]*state="frozen"/);
    expect(xml).toContain('<autoFilter ref="A1:L2"/>');
    expect(xml).toContain('orientation="landscape"');
  });
});
