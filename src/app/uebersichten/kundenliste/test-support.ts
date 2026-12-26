/**
 * Reads a finished `.xlsx` back, for the workbook's unit test and the e2e spec. Test-only. It opens
 * the bytes rather than the library's input, so it holds for whatever library writes them.
 */

import { inflateRawSync } from "node:zlib";

export interface ReadCell {
  readonly value: string | number;
  readonly formula: boolean;
  /** The number format the cell is shown in, or `null` for the default. */
  readonly format: string | null;
  readonly bold: boolean;
}

export interface ReadSheet {
  readonly name: string;
  /** Per row, the cells that hold something, by column letter. */
  readonly rows: ReadonlyArray<Readonly<Record<string, ReadCell>>>;
  readonly xml: string;
}

/** The parts of a zip archive by name, off its central directory. */
function unzip(bytes: Buffer): Map<string, string> {
  const parts = new Map<string, string>();
  const end = bytes.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
  let at = bytes.readUInt32LE(end + 16);
  for (let left = bytes.readUInt16LE(end + 10); left > 0; left -= 1) {
    const nameLength = bytes.readUInt16LE(at + 28);
    const name = bytes.toString("utf8", at + 46, at + 46 + nameLength);
    const local = bytes.readUInt32LE(at + 42);
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    const data = bytes.subarray(start, start + bytes.readUInt32LE(at + 20));
    const compressed = bytes.readUInt16LE(at + 10) !== 0;
    parts.set(name, (compressed ? inflateRawSync(data) : data).toString("utf8"));
    at += 46 + nameLength + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
  }
  return parts;
}

function part(parts: Map<string, string>, name: string): string {
  const found = parts.get(name);
  if (found === undefined) {
    throw new RangeError(`the file has no part ${name}`);
  }
  return found;
}

function unescape(xml: string): string {
  return xml
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");
}

function attribute(tag: string, name: string): string | null {
  return new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? null;
}

/** The number format and weight of each cell style, in the order cells refer to them. */
function cellStyles(styles: string): ReadonlyArray<Pick<ReadCell, "format" | "bold">> {
  const custom = new Map(
    [...styles.matchAll(/<numFmt [^>]*>/g)].map(([tag]) => [
      attribute(tag, "numFmtId"),
      unescape(attribute(tag, "formatCode") ?? ""),
    ]),
  );
  const bold = [...styles.matchAll(/<font>([\s\S]*?)<\/font>/g)].map(([, font]) =>
    font.includes("<b/>"),
  );
  const listed = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1] ?? "";
  return [...listed.matchAll(/<xf[^>]*>/g)].map(([tag]) => ({
    format: custom.get(attribute(tag, "numFmtId")) ?? null,
    bold: bold[Number(attribute(tag, "fontId") ?? 0)] ?? false,
  }));
}

export function readXlsx(bytes: Uint8Array): ReadSheet {
  const parts = unzip(Buffer.from(bytes));
  const xml = part(parts, "xl/worksheets/sheet1.xml");
  const strings = [...part(parts, "xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map(
    ([, item]) =>
      [...item.matchAll(/<t(?: [^>]*)?>([^<]*)<\/t>/g)].map(([, text]) => unescape(text)).join(""),
  );
  const styles = cellStyles(part(parts, "xl/styles.xml"));
  const rows = [...xml.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map(([, row]) =>
    Object.fromEntries(
      [...row.matchAll(/<c ([^>]*[^/])>([\s\S]*?)<\/c>/g)].map(([, tag, content]) => {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(content)?.[1] ?? "";
        const cell: ReadCell = {
          value: attribute(tag, "t") === "s" ? strings[Number(raw)] : Number(raw),
          formula: content.includes("<f"),
          ...(styles.at(Number(attribute(tag, "s") ?? 0)) ?? { format: null, bold: false }),
        };
        return [(attribute(tag, "r") ?? "").replace(/\d+/, ""), cell];
      }),
    ),
  );
  const name = /<sheet [^>]*>/.exec(part(parts, "xl/workbook.xml"))?.[0] ?? "";
  return { name: unescape(attribute(name, "name") ?? ""), rows, xml };
}
