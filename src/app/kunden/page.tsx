/**
 * The Kunden-verwalten hub at /kunden (US-15.3, US-17.2) — the customer list and, above it, the three
 * things staff do with customers.
 *
 * Built the way the spreadsheet was read: one dense table sorted by customer number, filters above,
 * nothing between the rows. Every value is already worked out by `listCustomers`; this page lays them
 * out and computes nothing.
 *
 * **A read, entirely**: a plain GET form carries the filters, which is what puts them in the URL
 * (FR-5) — DF share one machine, and "the list I was looking at" has to survive a reload and be
 * passable to a colleague as a link.
 *
 * The group balance deliberately does not move with the filters: it answers a question about the
 * whole register (US-01).
 */

import { IdCard, Search, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { countCardsDueForReissue } from "@/application/customers/cards-due-for-reissue";
import {
  listCustomers,
  type CustomerListRow,
  type CustomerListView,
} from "@/application/customers/list-customers";
import { proposeRegistration } from "@/application/customers/propose-registration";
import { listWaiting } from "@/application/waiting-list/list-waiting";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { isBlankDay, parseCalendarDay } from "@/domain/calendarDay";
import type { CampaignReminderFilter } from "@/domain/campaign/campaignReminder";
import { EXPIRING_SOON_DAYS, type CertificateState } from "@/domain/customer/certificate";
import { DomainError, InvalidCalendarDay } from "@/domain/errors";
import { de } from "@/i18n/de";
import { germanDate } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { FREE_SLOT_ACCENT } from "../accents";
import { FoldChevron } from "../disclosure";
import { FieldRejection } from "../field-mark";
import { marking } from "../field-refusal";
import { NoteAttentionMark } from "../note-attention";
import { selectClass } from "../select";
import { waitingListDeps } from "../warteliste/deps";
import {
  canonicalQuery,
  canonicalCounts,
  NO_COUNT,
  readCounts,
  type CountFilter,
} from "./count-filter";
import { customerDeps } from "./deps";
import { H1, SHELL } from "../shell";
import { CustomerCells, CustomerHeads, LastHandoutCell, LastHandoutHead } from "./customer-cells";

/**
 * Half of what the list shows changes at midnight with nothing being written — a 13th birthday, a
 * lapsing certificate. A cached render would quietly stop being true.
 */
export const dynamic = "force-dynamic";

const STATUS_OPTIONS = ["ACTIVE", "BLOCKED", "ARCHIVED"] as const;
const GROUP_OPTIONS = ["RED", "BLUE"] as const;
const CERTIFICATE_OPTIONS = ["VALID", "EXPIRING_SOON", "EXPIRED"] as const;
/** The reminder filter's states as the URL spells them; no reminder id, by design (US-49). */
const CAMPAIGN_REMINDER_OPTIONS = {
  abgehakt: "TICKED",
  offen: "UNTICKED",
} as const satisfies Record<string, CampaignReminderFilter>;
type CampaignReminderParam = keyof typeof CAMPAIGN_REMINDER_OPTIONS;
const CAMPAIGN_REMINDER_PARAMS = [
  "abgehakt",
  "offen",
] as const satisfies ReadonlyArray<CampaignReminderParam>;

/**
 * A day filter as typed, and the day it names — `null` when the text names none. The text is kept
 * either way: an unreadable day is shown back and marked rather than swallowed, whether it was typed
 * into the field or into the URL. Blank is "not filtered", like every other parameter here.
 */
interface DayFilter {
  readonly text: string;
  readonly day: Date | null;
}

const dayParam = z
  .string()
  .optional()
  .catch(undefined)
  .transform((text): DayFilter | undefined => {
    if (text === undefined || isBlankDay(text)) {
      return undefined;
    }
    try {
      return { text, day: parseCalendarDay(text) };
    } catch (error: unknown) {
      if (error instanceof InvalidCalendarDay) {
        return { text, day: null };
      }
      throw error;
    }
  });

const countParam = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .catch(undefined)
  .transform(readCounts);

/**
 * The filters as the URL carries them, in German like every other query parameter. Every field falls
 * back to "not filtered" rather than refusing the page: a query string is typed and copied by hand,
 * and an unreadable `status=foo` is a filter nobody set, not a broken register.
 */
const filterParams = z.object({
  suche: z.string().optional().catch(undefined),
  status: z.enum(STATUS_OPTIONS).optional().catch(undefined),
  gruppe: z.enum(GROUP_OPTIONS).optional().catch(undefined),
  nachweis: z.enum(CERTIFICATE_OPTIONS).optional().catch(undefined),
  aktion: z.enum(CAMPAIGN_REMINDER_PARAMS).optional().catch(undefined),
  /** A checkbox: present and `1` when ticked, absent otherwise — so the default is a clean URL. */
  archiv: z.literal("1").optional().catch(undefined),
  /** Repeated, one per ticked box (`kinder=1&kinder=7`) — see `count-filter.ts`. */
  erwachsene: countParam,
  kinder: countParam,
  "ausgabe-vor": dayParam,
  "nachweis-vor": dayParam,
});

type Filters = z.infer<typeof filterParams>;

/** The three filter selects, styled from the same string so they cannot drift apart. */
const FILTER_SELECT = selectClass();

/** The German name of a certificate state as a *filter option*, which spells out what it includes. */
function certificateFilterLabel(state: CertificateState): string {
  const labels: Record<CertificateState, string> = {
    VALID: de.customerList.certificateFilters.VALID,
    EXPIRING_SOON: de.customerList.certificateFilters.expiringSoon(EXPIRING_SOON_DAYS),
    EXPIRED: de.customerList.certificateFilters.EXPIRED,
  };
  return labels[state];
}

/**
 * The filters in force, for the line above the table and the message where it would be empty — one
 * list, so the two cannot name different filters. Archived households are named every time, default
 * or not: „keine Treffer“ under a hidden-by-default filter is how staff conclude a household was
 * deleted (US-11, PRD §6).
 */
function activeFilters(
  filters: Filters,
  search: string,
  campaignReminder: CustomerListView["campaignReminder"],
): ReadonlyArray<string> {
  const clauses = de.customerList.filterClauses;
  const named: string[] = [];
  if (search !== "") {
    named.push(clauses.search(search));
  }
  if (filters.status !== undefined) {
    named.push(clauses.status(de.customers.status[filters.status]));
  }
  if (filters.gruppe !== undefined) {
    named.push(clauses.group(de.customers.groups[filters.gruppe]));
  }
  if (filters.nachweis !== undefined) {
    named.push(clauses.certificate(certificateFilterLabel(filters.nachweis)));
  }
  // The filter `listCustomers` applied, not the one asked for: a kept link may name none (US-49).
  if (campaignReminder !== null && campaignReminder.filter !== null) {
    const state = de.customerList.filters.campaignReminder[campaignReminder.filter];
    named.push(clauses.campaignReminder(campaignReminder.name, state));
  }
  if (filters.erwachsene !== undefined) {
    named.push(clauses.grownUps(filters.erwachsene));
  }
  if (filters.kinder !== undefined) {
    named.push(clauses.children(filters.kinder));
  }
  const lastHandoutBefore = filters["ausgabe-vor"]?.day ?? null;
  if (lastHandoutBefore !== null) {
    named.push(clauses.lastHandoutBefore(germanDate(lastHandoutBefore)));
  }
  const certificateEndsBefore = filters["nachweis-vor"]?.day ?? null;
  if (certificateEndsBefore !== null) {
    named.push(clauses.certificateEndsBefore(germanDate(certificateEndsBefore)));
  }
  named.push(filters.archiv === "1" ? clauses.archivedIncluded : clauses.archivedHidden);
  return named;
}

function CustomerRow({ row }: { row: CustomerListRow }): React.ReactElement {
  // Dimmed *and* carrying the word „archiviert“: shading alone is a distinction only some readers
  // can make, and this is the one row whose number may already belong to somebody else (US-10).
  const archived = row.status === "ARCHIVED";

  return (
    <TableRow
      data-testid="customer-row"
      data-customer-number={row.customerNumber}
      data-status={row.status}
      className={archived ? "bg-muted/50 text-muted-foreground" : undefined}
    >
      <CustomerCells
        row={row}
        link={{ href: `/kunden/${row.customerId}`, testId: "customer-row-link" }}
        mark={
          row.noteAttention ? <NoteAttentionMark customerNumber={row.customerNumber} /> : undefined
        }
      />
      <LastHandoutCell row={row} />
    </TableRow>
  );
}

/**
 * One filter control and the label that names it. A real `<label htmlFor>`, so it survives the
 * control being moved; a plain `<label>` rather than the `Label` primitive, which is `"use client"`
 * and would drag the whole form across a client boundary for a font weight.
 */
function FilterField({
  id,
  label,
  refused = false,
  truncateLabel = false,
  className,
  children,
}: {
  id: string;
  label: string;
  /** Reddens the label, as on every refused field (`ui_styling_guide.md` §7). */
  refused?: boolean;
  /**
   * One line beside other fields, so a label DF named cannot push its control below the row's; the
   * accessible name stays whole, and the single column of a phone still wraps it.
   */
  truncateLabel?: boolean;
  className?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={id}
        title={truncateLabel ? label : undefined}
        className={cn(
          "text-sm font-medium",
          refused && "text-destructive",
          truncateLabel && "sm:truncate",
        )}
      >
        {label}
      </label>
      {children}
    </div>
  );
}

/**
 * A day filter: the text as typed, and an unreadable one marked under the field. It still filters
 * nothing — the page has nothing to refuse, only a day it could not read.
 */
function DayFilterField({
  id,
  name,
  label,
  value,
  testId,
  className,
}: {
  id: string;
  name: string;
  label: string;
  value: DayFilter | undefined;
  testId: string;
  className?: string;
}): React.ReactElement {
  const problem = value?.day === null ? de.customers.errors.notADate : null;
  return (
    <FilterField id={id} label={label} refused={problem !== null} className={className}>
      <DateInput
        id={id}
        name={name}
        data-testid={testId}
        placeholder={de.day.placeholder}
        defaultValue={value?.text ?? ""}
        {...marking(name, id, problem)}
      />
      {problem === null ? null : (
        <FieldRejection id={id} problem={problem} testId={`${testId}-error`} />
      )}
    </FilterField>
  );
}

/**
 * An Excel-style count filter: a native `<details>` holding one native checkbox per count that
 * occurs. Not Radix `DropdownMenu`, which portals out of the `<form>` so its boxes would submit
 * nothing; and a tick waits for „Filtern“ like every other control here.
 *
 * The summary states the filter **in force** — the URL's, not the boxes' — and its visible part is
 * the choice alone, the label standing above it as over every other field. A set filter also wears
 * the primary edge: the word and the colour together (`ui_styling_guide.md` §5).
 */
function CountFilterField({
  id,
  name,
  label,
  counts,
  filter,
  className,
}: {
  id: string;
  name: string;
  label: string;
  counts: ReadonlyArray<number>;
  filter: CountFilter;
  className?: string;
}): React.ReactElement {
  const labelId = `${id}-label`;
  const set = filter !== undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {/* A `<summary>` is not labelable (guide §6): the label names the boxes' group instead. */}
      <span id={labelId} className="text-sm font-medium">
        {label}
      </span>
      <details className="group relative" data-testid={id}>
        <summary
          data-testid={`${id}-summary`}
          data-set={set ? "true" : "false"}
          className={cn(
            FILTER_SELECT,
            "flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden",
            set && "border-primary font-semibold ring-1 ring-primary ring-inset",
          )}
        >
          <span className="truncate">
            <span className="sr-only">{de.customerList.filters.countLead(label)}</span>
            {de.customerList.filters.countChoice(filter)}
          </span>
          <FoldChevron />
        </summary>
        {/* Above the sticky table header (`z-10`), and over the content rather than pushing the
            table down. */}
        <fieldset
          aria-labelledby={labelId}
          className="absolute top-full left-0 z-20 mt-1 flex max-h-72 min-w-full flex-col gap-1 overflow-y-auto rounded-[10px] border border-input bg-card p-2 shadow-card"
        >
          <input type="hidden" name={name} value={NO_COUNT} />
          {counts.map((count) => (
            <label
              key={count}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-base tabular-nums hover:bg-muted"
            >
              <input
                type="checkbox"
                name={name}
                value={count}
                data-testid={`${id}-${count}`}
                defaultChecked={filter === undefined || filter.includes(count)}
                className="size-4 accent-primary"
              />
              {count}
            </label>
          ))}
        </fieldset>
      </details>
    </div>
  );
}

/**
 * The filters, as a plain GET form. No JavaScript: submitting navigates, which is what writes the
 * filters into the URL and makes the view bookmarkable.
 *
 * The three selects stay **native** `<select>` elements — Radix's `Select` renders a button plus a
 * portalled listbox, which neither `selectOption` nor `toHaveValue` can drive.
 *
 * **„Zurücksetzen“ is a plain `<a>`, not a `Link`.** Every control here is uncontrolled and React
 * writes `defaultValue` only on mount, so a router navigation reconciles the existing DOM and a dirty
 * field keeps its value against the new default — leaving an unfiltered table under four controls
 * still showing the old filters. A document navigation rebuilds the form. Submitting is already one,
 * which is why only the reset ever showed this.
 */
function FilterForm({
  filters,
  search,
  view,
}: {
  filters: Filters;
  search: string;
  view: CustomerListView;
}): React.ReactElement {
  return (
    <form method="get" className="flex flex-col gap-3">
      {/* Five columns on a wide screen so the second row's controls are as wide as the selects and
          line up under them; the search spans the first two. */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_repeat(4,minmax(0,1fr))]">
        <FilterField
          id="filter-search"
          label={de.customerList.search.label}
          className="lg:col-span-2"
        >
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="filter-search"
              // Not `type="number"`: the same box takes a name and a card number's `k`.
              type="text"
              name="suche"
              data-testid="customer-search"
              placeholder={de.customerList.search.placeholder}
              defaultValue={search}
              autoComplete="off"
              className="pl-10"
            />
          </div>
        </FilterField>

        <FilterField id="filter-status" label={de.customerList.filters.status}>
          <select
            id="filter-status"
            name="status"
            data-testid="status-filter"
            defaultValue={filters.status ?? ""}
            className={FILTER_SELECT}
          >
            <option value="">{de.customerList.filters.all}</option>
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {de.customers.status[status]}
              </option>
            ))}
          </select>
        </FilterField>

        <FilterField id="filter-group" label={de.customerList.filters.group}>
          <select
            id="filter-group"
            name="gruppe"
            data-testid="group-filter"
            defaultValue={filters.gruppe ?? ""}
            className={FILTER_SELECT}
          >
            <option value="">{de.customerList.filters.all}</option>
            {GROUP_OPTIONS.map((group) => (
              <option key={group} value={group}>
                {de.customers.groups[group]}
              </option>
            ))}
          </select>
        </FilterField>

        <FilterField id="filter-certificate" label={de.customerList.filters.certificate}>
          <select
            id="filter-certificate"
            name="nachweis"
            data-testid="certificate-filter"
            defaultValue={filters.nachweis ?? ""}
            className={FILTER_SELECT}
          >
            <option value="">{de.customerList.filters.all}</option>
            {CERTIFICATE_OPTIONS.map((state) => (
              <option key={state} value={state}>
                {certificateFilterLabel(state)}
              </option>
            ))}
          </select>
        </FilterField>

        {/* Absent rather than disabled while no reminder is on (US-49). On `lg` it takes the first
            cell of the second row, which „Erwachsene“'s `col-start-2` leaves empty without it. */}
        {view.campaignReminder === null ? null : (
          <FilterField
            id="filter-campaign-reminder"
            label={view.campaignReminder.name}
            truncateLabel
          >
            <select
              id="filter-campaign-reminder"
              name="aktion"
              data-testid="campaign-reminder-filter"
              defaultValue={filters.aktion ?? ""}
              className={FILTER_SELECT}
            >
              <option value="">{de.customerList.filters.all}</option>
              {CAMPAIGN_REMINDER_PARAMS.map((param) => (
                <option key={param} value={param}>
                  {de.customerList.filters.campaignReminder[CAMPAIGN_REMINDER_OPTIONS[param]]}
                </option>
              ))}
            </select>
          </FilterField>
        )}

        <CountFilterField
          id="grown-ups-filter"
          name="erwachsene"
          label={de.customerList.filters.grownUps}
          counts={view.grownUpCounts}
          filter={filters.erwachsene}
          className="lg:col-start-2"
        />
        <CountFilterField
          id="children-filter"
          name="kinder"
          label={de.customerList.filters.children}
          counts={view.childCounts}
          filter={filters.kinder}
        />
        <DayFilterField
          id="filter-last-handout-before"
          name="ausgabe-vor"
          label={de.customerList.filters.lastHandoutBefore}
          value={filters["ausgabe-vor"]}
          testId="last-handout-filter"
        />
        <DayFilterField
          id="filter-certificate-ends-before"
          name="nachweis-vor"
          label={de.customerList.filters.certificateEndsBefore}
          value={filters["nachweis-vor"]}
          testId="certificate-end-filter"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Ticked deliberately, never by default (FR-4). Unticked it submits nothing at all, so the
            plain /kunden URL is the working view of who DF serves. Native, because the action reads
            it as presence in the FormData and Radix's Checkbox submits nothing of its own. */}
        <div className="flex items-center gap-2">
          <input
            id="filter-archived"
            type="checkbox"
            name="archiv"
            value="1"
            data-testid="archived-toggle"
            defaultChecked={filters.archiv === "1"}
            className="size-4 accent-primary"
          />
          <label htmlFor="filter-archived" className="text-sm">
            {de.customerList.filters.includeArchived}
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit">{de.customerList.filters.submit}</Button>
          {/* A plain `<a>`, and the one link on the screen that is deliberately not a `Link`: see
              the note above. */}
          <Button variant="ghost" asChild>
            <a href="/kunden">{de.customerList.filters.reset}</a>
          </Button>
        </div>
      </div>
    </form>
  );
}

/**
 * The overview card: the group balance, and the two customer actions that are not the primary one.
 *
 * Both links carry a count, shown at zero too, so "nothing to do" is readable without opening the
 * list (US-13.4, US-18.1). Neutral grey deliberately: a badge that looks like an alarm is how staff
 * learn to ignore the list it counts (PRD §6). Each badge sits *inside* its link, so the number is
 * part of what is clicked.
 *
 * `freeSlot` is the one thing separating them — a queue that can be served *now* reads differently
 * from one that merely exists (US-18.2) — and it still names nobody.
 *
 * The balance does not move with the filters: it answers a question about the whole register (FR-3).
 */
function Overview({
  cardsDue,
  waiting,
  freeSlot,
  groupCounts,
}: {
  cardsDue: number;
  waiting: number;
  freeSlot: boolean;
  groupCounts: { readonly red: number; readonly blue: number };
}): React.ReactElement {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{de.customerList.overviewTitle}</h2>
        </CardTitle>
        <CardAction data-testid="customer-actions" className="flex flex-wrap items-center gap-1">
          {/* The word underlined, not the badge: a link's underline reaches every flex item in it. */}
          <Button variant="ghost" className="[a&]:no-underline" asChild>
            <Link href="/warteliste" data-testid="hub-waiting-list">
              <Users aria-hidden="true" data-icon="inline-start" />
              <span className="underline underline-offset-4">
                {de.customerList.actions.waitingList}
              </span>
              {/* The state is on the element as data, not only in its colour, so a spec asserts what
                  the badge means rather than what shade it happens to be painted. */}
              <Badge
                variant="secondary"
                data-testid="waiting-list-badge"
                data-free-slot={freeSlot ? "true" : "false"}
                className={freeSlot ? FREE_SLOT_ACCENT : undefined}
              >
                {de.customerList.actions.waitingListBadge(waiting, freeSlot)}
              </Badge>
            </Link>
          </Button>
          <Button variant="ghost" className="[a&]:no-underline" asChild>
            <Link href="/karten-neuausstellung" data-testid="hub-cards-due">
              {/* The card glyph the reissue controls wear, so the hub link and the action it
                  leads to read as one thing across three screens. */}
              <IdCard aria-hidden="true" data-icon="inline-start" />
              <span className="underline underline-offset-4">
                {de.customerList.actions.cardsDue}
              </span>
              <Badge variant="secondary" data-testid="cards-due-badge">
                {de.customerList.actions.cardsDueBadge(cardsDue)}
              </Badge>
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      {/* The balance and its explanation side by side rather than stacked: the sentence is what the
          number means, and a screen whose first job is the register below cannot spend a band on
          each of them. */}
      <CardContent className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p
          data-testid="group-counts"
          data-red={groupCounts.red}
          data-blue={groupCounts.blue}
          className="text-2xl font-semibold tabular-nums"
        >
          {de.customerList.groupBalance(groupCounts.red, groupCounts.blue)}
        </p>
        <p className="max-w-prose text-sm text-muted-foreground">
          {de.customerList.groupBalanceHint}
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * The register itself.
 *
 * **The sticky header takes three overflow overrides** (`docs/guideline/ui_styling_guide.md` §3):
 * `Card` ships `overflow-hidden` and `Table` wraps itself in `overflow-x-auto`, and either alone makes
 * *itself* the scrollport, so the header parks at the top of a box as tall as the table. Below `xl`
 * the container keeps its horizontal scroll and the header gives up sticking — measured, not guessed:
 * nine columns need about 1000px, which a `lg` content box does not have.
 *
 * **The stickiness carries the same `xl:` as the overflow, and has to.** A sticky offset is measured
 * from the scrollport, and which element that is changes at this breakpoint. `top-[52px]` against a
 * container whose scroll top is 0 pushes the header 52px *down*, opaque, exactly over the first row —
 * which reads as a customer missing from the register, and flips on a resize or a zoom step.
 */
function CustomerTable({ rows }: { rows: ReadonlyArray<CustomerListRow> }): React.ReactElement {
  return (
    <Table data-testid="customer-table" containerClassName="overflow-x-auto xl:overflow-x-visible">
      <TableHeader className="z-10 bg-card xl:sticky xl:top-[52px]">
        <TableRow className="hover:bg-transparent">
          <CustomerHeads />
          <LastHandoutHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <CustomerRow key={row.customerId} row={row} />
        ))}
      </TableBody>
    </Table>
  );
}

/**
 * What the screen says before DF has configured anything: the list cannot price a household before a
 * head has a price (US-14). The installation is unfinished rather than broken, so the page points at
 * the settings rather than being an error screen.
 */
function NoSettings(): React.ReactElement {
  return (
    <main className={SHELL}>
      <h1 className={H1}>{de.customerList.heading}</h1>
      <Alert>
        <AlertDescription>{de.settings.errors.noSettings}</AlertDescription>
      </Alert>
      <Button className="self-start" asChild>
        <Link href="/einstellungen">{de.home.settingsLink}</Link>
      </Button>
    </main>
  );
}

export default async function CustomerListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<React.ReactElement> {
  const params = await searchParams;
  const filters = filterParams.parse(params);
  const search = filters.suche?.trim() ?? "";

  let view: CustomerListView;
  try {
    view = await listCustomers(customerDeps, {
      search,
      // One status or none, though the use case takes a subset: a multi-select would be a control to
      // learn rather than a question to answer (PRD §6).
      status: filters.status === undefined ? undefined : [filters.status],
      group: filters.gruppe,
      certificate: filters.nachweis,
      grownUps: filters.erwachsene,
      children: filters.kinder,
      campaignReminder:
        filters.aktion === undefined ? undefined : CAMPAIGN_REMINDER_OPTIONS[filters.aktion],
      includeArchived: filters.archiv === "1",
      // An unreadable day filters nothing; the field says so (`DayFilterField`).
      lastHandoutBefore: filters["ausgabe-vor"]?.day ?? undefined,
      certificateEndsBefore: filters["nachweis-vor"]?.day ?? undefined,
    });
  } catch (error: unknown) {
    if (error instanceof DomainError && error.code === "NoSettingsInForce") {
      return <NoSettings />;
    }
    throw error;
  }

  // Every box ticked is no filter, and the link should say so (`count-filter.ts`). Outside the
  // `try`: `redirect` throws, and the catch above is for settings.
  const canonical = canonicalQuery(params, {
    erwachsene: canonicalCounts(filters.erwachsene, view.grownUpCounts),
    kinder: canonicalCounts(filters.kinder, view.childCounts),
  });
  if (canonical !== null) {
    redirect(canonical === "" ? "/kunden" : `/kunden?${canonical}`);
  }

  // The hub's two signals, neither of which the list can show: cards fallen behind, and applicants
  // waiting — the latter marked when a customer number is free.
  const [cardsDue, places, proposal] = await Promise.all([
    countCardsDueForReissue(customerDeps),
    listWaiting(waitingListDeps),
    // Caught here as well as in `listCustomers`, because a saved change is in force immediately: no
    // quota means no answer about a free slot, and the badge falls back to its neutral state.
    proposeRegistration(customerDeps).catch((error: unknown) => {
      if (error instanceof DomainError && error.code === "NoSettingsInForce") {
        return null;
      }
      throw error;
    }),
  ]);

  // Whether anybody is waiting at all. Who that is belongs to /kunden/neu (US-18.3).
  const anybodyWaiting = places.length > 0;
  const freeNumber = proposal?.customerNumber ?? null;

  const filtered = activeFilters(filters, search, view.campaignReminder);
  // "Nothing is filtered" is the plain /kunden URL: the archived clause is always in `filtered`, so
  // it alone must not make the register look filtered.
  const unfiltered = filtered.length === 1 && filters.archiv === undefined;

  return (
    <main className={SHELL}>
      {/* The one *write* on this screen stands beside the heading, where the page skeleton puts a
          screen's primary action — rather than opening a band of its own above the register. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={H1}>{de.customerList.heading}</h1>
        <Button asChild>
          <Link href="/kunden/neu" data-testid="hub-new-customer">
            <UserPlus aria-hidden="true" />
            {de.customerList.actions.newCustomer}
          </Link>
        </Button>
      </div>

      {/* No banner here any more (US-18.3). Naming one applicant and one number at the top of the
          register was a decision about somebody else standing in front of the thing staff came for;
          it now stands on /kunden/neu, where the number is actually about to be handed out. What
          survives here is the badge — the same fact, stated quietly. */}
      <Overview
        cardsDue={cardsDue}
        waiting={places.length}
        // Both halves required: a free number with nobody waiting is not news, and a queue with no
        // number to give out is what the badge already states plainly (US-18.2).
        freeSlot={anybodyWaiting && freeNumber !== null}
        groupCounts={view.groupCounts}
      />

      {/* One card, because the filters have no meaning apart from the table they filter: a wrapped
          control row inside a card still reads as one form, which loose page furniture does not. */}
      <Card className="overflow-visible">
        <CardHeader>
          <CardTitle>
            <h2>{de.customerList.listTitle}</h2>
          </CardTitle>
          {view.rows.length === 0 ? null : (
            <CardAction data-testid="customer-list-count" className="text-sm text-muted-foreground">
              {de.customerList.resultCount(view.rows.length)}
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <FilterForm filters={filters} search={search} view={view} />
          {view.rows.length === 0 ? (
            <Alert role="status">
              <AlertDescription data-testid="customer-list-empty">
                {unfiltered
                  ? de.customerList.empty.unfiltered
                  : de.customerList.empty.filtered(filtered.join(", "))}
              </AlertDescription>
            </Alert>
          ) : (
            <>
              {/* What the table below is showing, whenever it is not everything. Between the
                  controls that caused it and the rows it describes, and muted rather than an
                  alert — a filter is not a fault (guide §5).

                  Absent, rather than reading "nichts gefiltert", on the plain register: the line's
                  being there at all is what answers "was this list filtered?", which is the
                  question a full table and a filtered one gave the same answer to. The empty branch
                  says nothing here because it states these same clauses itself. */}
              {unfiltered ? null : (
                <p
                  data-testid="customer-list-filters"
                  // Weight and not colour: the checkbox's hint sits directly above, muted and
                  // smaller, and colour would make a filter look like a fault.
                  className="text-sm font-medium text-muted-foreground"
                >
                  {de.customerList.filterSummary(filtered.join(", "))}
                </p>
              )}
              <CustomerTable rows={view.rows} />
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
