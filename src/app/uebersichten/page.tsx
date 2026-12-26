/**
 * The Übersichten tab (US-38.2): every list DF look something up in, one click away, with its size
 * on it. An overview is pulled rather than pushed, so an entry at 0 is shown — „none due" is an answer.
 * Which of these lists is also a to-do on Start is `listToDos`'s decision, not this page's.
 */

import { Download } from "lucide-react";
import Link from "next/link";
import { readOverviews } from "@/application/overviews/read-overviews";
import { readCurrentSettings } from "@/application/settings/read-current-settings";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DomainError } from "@/domain/errors";
import { de } from "@/i18n/de";
import { cn } from "@/lib/utils";
import { H1, SHELL } from "../shell";
import { overviewDeps } from "./deps";
import { LIST_ROW, ListLink } from "./list-link";

/** A birthday overtakes a card at midnight with nothing written, so a cached count would go stale. */
export const dynamic = "force-dynamic";

function Area({
  heading,
  children,
}: {
  heading: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[19px] leading-7 font-bold">{heading}</h2>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

/** Whether a household can be priced today, without which there is no customer list to hand out. */
async function settingsInForce(): Promise<boolean> {
  try {
    await readCurrentSettings(overviewDeps);
    return true;
  } catch (error) {
    if (error instanceof DomainError && error.code === "NoSettingsInForce") {
      return false;
    }
    throw error;
  }
}

/**
 * The customer list as a file (US-52). No `ListLink`: it opens nothing, so it has no chevron, and a
 * count before „Kundenliste" would read as that many lists. A plain `<a>`, because `next/link` would
 * prefetch the file.
 */
function CustomerListDownload(): React.ReactElement {
  return (
    <a
      href="/uebersichten/kundenliste"
      data-testid="customer-list-download"
      className={cn(LIST_ROW, "gap-3 text-base")}
    >
      <Download aria-hidden="true" className="size-5 shrink-0" />
      {de.customerList.export.download}
    </a>
  );
}

function NoSettings(): React.ReactElement {
  return (
    <div data-testid="customer-list-not-configured" className="flex max-w-xl flex-col gap-2">
      <Alert>
        <AlertDescription>{de.settings.errors.noSettings}</AlertDescription>
      </Alert>
      <Button className="self-start" asChild>
        <Link href="/einstellungen">{de.home.settingsLink}</Link>
      </Button>
    </div>
  );
}

export default async function OverviewsPage(): Promise<React.ReactElement> {
  const [overviews, configured] = await Promise.all([
    readOverviews(overviewDeps),
    settingsInForce(),
  ]);
  const areas = de.overviews.areas;

  return (
    <main className={SHELL}>
      <h1 className={H1}>{de.nav.overviews}</h1>

      <Area heading={areas.customers}>
        <ListLink
          list="cardsDue"
          count={overviews.cardsDue}
          linkTestId="overview-cards-due-link"
          valueTestId="overview-cards-due"
        />
        <ListLink
          list="cardsToPrint"
          count={overviews.cardsToPrint}
          linkTestId="overview-cards-to-print-link"
          valueTestId="overview-cards-to-print"
        />
        {configured ? <CustomerListDownload /> : <NoSettings />}
      </Area>

      <Area heading={areas.distribution}>
        <ListLink
          list="pastSessions"
          count={overviews.pastSessions}
          linkTestId="overview-past-sessions-link"
          valueTestId="overview-past-sessions"
        />
      </Area>
    </main>
  );
}
