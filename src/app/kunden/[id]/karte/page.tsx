/**
 * The digital customer card — what staff read across the desk while transcribing a card by hand or
 * typing it into the printing system DF already owns. Laid out card-shaped and large, and
 * deliberately producing no PDF and carrying no print stylesheet
 * (`tasks/prd-us-02-issue-customer-card.md` §US-02.4).
 *
 * Nothing is computed here; `readCard` derives it all.
 */

import Link from "next/link";
import { readCard, type CardView } from "@/application/customers/read-card";
import { Button } from "@/components/ui/button";
import { DomainError } from "@/domain/errors";
import { de } from "@/i18n/de";
import { displayName, germanDate } from "@/i18n/format";
import { customerDeps } from "../../deps";
import { ReissueControls } from "../reissue-controls";

/** Whether the household still matches its card is derived per request: a birthday moves it. */
export const dynamic = "force-dynamic";

/** The group's colour, so the card is recognisable at a glance the way the physical one is. */
const GROUP_STYLES = {
  RED: "bg-red-600 text-white",
  BLUE: "bg-blue-700 text-white",
} as const;

function NotFound(): React.ReactElement {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-8">
      <h1 className="text-3xl font-semibold">{de.customers.cardView.heading}</h1>
      <p className="max-w-prose">{de.customers.errors.notFound}</p>
    </main>
  );
}

/** One big number with its label — the counts have to be legible from across a desk. */
function Count({
  label,
  value,
  testId,
}: {
  label: string;
  value: number;
  testId: string;
}): React.ReactElement {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm text-foreground/70">{label}</span>
      <span data-testid={testId} className="text-4xl font-semibold tabular-nums">
        {value}
      </span>
    </div>
  );
}

function Card({ view }: { view: CardView }): React.ReactElement {
  return (
    <section
      data-testid="customer-card"
      className="flex flex-col gap-6 rounded-xl border-2 border-foreground/20 p-8 shadow-sm"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm text-foreground/70">{de.customers.fields.cardNumber}</span>
          <span data-testid="card-number" className="text-5xl font-bold tabular-nums">
            {view.cardNumber}
          </span>
        </div>
        <span
          data-testid="card-group"
          className={`rounded-full px-4 py-2 text-lg font-semibold ${GROUP_STYLES[view.group]}`}
        >
          {de.customers.groups[view.group]}
        </span>
      </header>

      {/* Wrapped, never cut: this is the card the household is handed, and a name it does not
          carry in full is the one thing it may not print. */}
      <p data-testid="card-name" className="text-3xl break-words">
        {displayName(view)}
      </p>

      <div className="grid gap-6 sm:grid-cols-2">
        <Count
          label={de.customers.derived.grownUps}
          value={view.countsOnCard.grownUps}
          testId="grown-ups"
        />
        <Count
          label={de.customers.derived.children}
          value={view.countsOnCard.children}
          testId="children"
        />
      </div>

      <dl className="grid gap-2 text-sm text-foreground/70 sm:grid-cols-2">
        <div>
          <dt className="inline">{de.customers.cardView.issuedAt}: </dt>
          <dd className="inline font-medium">{germanDate(view.card.issuedAt)}</dd>
        </div>
        <div>
          <dt className="inline">{de.customers.cardView.issuedBecause}: </dt>
          <dd className="inline font-medium">{de.customers.cardReasons[view.card.reason]}</dd>
        </div>
        <div data-testid="card-printed-at">
          {view.card.printedAt === null ? (
            <>
              <dt className="inline">{de.customers.cardView.printed}: </dt>
              <dd className="inline font-medium">{de.customers.cardView.notYetPrinted}</dd>
            </>
          ) : (
            <>
              <dt className="inline">{de.customers.cardView.printedAt}: </dt>
              <dd className="inline font-medium">{germanDate(view.card.printedAt)}</dd>
            </>
          )}
        </div>
      </dl>
    </section>
  );
}

/**
 * Outside the card box on purpose: everything inside it is copied onto paper. Plain text, no tint —
 * an outdated card is never grounds to turn anyone away (US-13) — and the link goes to the list,
 * whose replacement carries the right reason; the loss button below would count a loss (US-09).
 */
function Changed({ view }: { view: CardView }): React.ReactElement | null {
  if (view.changed === null) {
    return null;
  }
  const { grownUps, children } = view.changed.countsToday;
  return (
    <p data-testid="card-changed" className="max-w-prose">
      {de.customers.cardView.changed(de.customers.derived.countsValue(grownUps, children))}{" "}
      <Link href="/karten-neuausstellung" className="font-medium underline underline-offset-4">
        {de.cardsDue.heading}
      </Link>
    </p>
  );
}

function Superseded({ view }: { view: CardView }): React.ReactElement {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">{de.customers.cardView.supersededHeading}</h2>
      {view.superseded.length === 0 ? (
        <p className="text-foreground/80">{de.customers.cardView.supersededNone}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {view.superseded.map((entry) => (
            <li key={entry.number} data-testid="superseded-card" className="text-foreground/80">
              {de.customers.cardView.supersededEntry(
                entry.number,
                germanDate(entry.card.issuedAt),
                entry.card.printedAt === null ? null : germanDate(entry.card.printedAt),
                de.customers.cardReasons[entry.card.reason],
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * How many cards this household has been through, and how many replaced a lost one — side by side
 * because a card replaced when a birthday overtook the printed counts (US-13) is not a loss.
 *
 * Both are stated and nothing more: no threshold, no colour that changes, no sentence at a high
 * count, because whether a number means anything is DF's judgement (§FR-4, §FR-5).
 */
function Issued({ view }: { view: CardView }): React.ReactElement {
  return (
    <section data-testid="cards-issued-section" className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">{de.customers.cardView.issuedHeading}</h2>
      <div className="grid gap-6 sm:grid-cols-2">
        <Count
          label={de.customers.cardView.issuedCount}
          value={view.cardsIssued}
          testId="cards-issued"
        />
        <Count
          label={de.customers.cardView.lossCount}
          value={view.reissuesForLoss}
          testId="reissues-for-loss"
        />
      </div>
    </section>
  );
}

export default async function CardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<React.ReactElement> {
  const { id } = await params;
  // A URL is typed as easily as clicked, so a non-numeric id gets the same answer as one nobody
  // holds: there is no such customer.
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return <NotFound />;
  }

  // Only the read is guarded: React renders the component after this function returns.
  let view: CardView;
  try {
    view = await readCard(customerDeps, numericId);
  } catch (error: unknown) {
    if (error instanceof DomainError && error.code === "CustomerNotFound") {
      return <NotFound />;
    }
    throw error;
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 p-8">
      <h1 className="text-3xl font-semibold">{de.customers.cardView.heading}</h1>
      <Card view={view} />
      <Changed view={view} />
      <Superseded view={view} />

      <Issued view={view} />

      {/* An archived household holds no slot, so `reissueCard` refuses them a card — offering the
          button would only be a way of finding that out. */}
      {view.status === "ARCHIVED" ? null : (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{de.customers.reissue.heading}</h2>
          <ReissueControls
            customerId={view.customerId}
            cardNumber={view.cardNumber}
            nextCardNumber={view.nextCardNumber}
          />
        </section>
      )}

      {/* The same control as the other two ways to a record, and for the same reason: it navigates
          and writes nothing, so it carries no border. It was the last hand-styled link in the app —
          an underline of its own, agreeing with nothing.

          `self-start` is not decoration. `main` is a flex column, whose `align-items: stretch` would
          otherwise pull an `inline-flex` Button across the full width of the page. */}
      <Button variant="ghost" asChild className="self-start">
        <Link href={`/kunden/${view.customerId}`}>{de.customers.cardView.backToCustomer}</Link>
      </Button>
    </main>
  );
}
