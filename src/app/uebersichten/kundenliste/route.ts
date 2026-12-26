/**
 * The customer list as a download (US-52): what `/kunden` lists unfiltered, so no parameter is read.
 * A GET and no audit entry, unlike the backup — nothing is written by it.
 */

import { redirect } from "next/navigation";
import { listCustomers, type CustomerListView } from "@/application/customers/list-customers";
import { berlinDayKey } from "@/domain/distribution/attendance";
import { DomainError } from "@/domain/errors";
import { de } from "@/i18n/de";
import { overviewDeps } from "../deps";
import { customerListWorkbook } from "./workbook";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  let list: CustomerListView;
  try {
    list = await listCustomers(overviewDeps, {});
  } catch (error) {
    if (error instanceof DomainError && error.code === "NoSettingsInForce") {
      redirect("/uebersichten");
    }
    throw error;
  }
  const madeOn = berlinDayKey(overviewDeps.clock.now());
  const file = await customerListWorkbook(list.rows, madeOn);
  return new Response(new Blob([file.slice()]), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${de.customerList.export.fileName(madeOn)}"`,
      "Cache-Control": "no-store",
    },
  });
}
