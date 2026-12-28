/**
 * The customer record — everything known about one household, and everything editable about them
 * (`tasks/prd-us-16-maintain-customer-record.md` §US-16.5).
 *
 * `readCustomer` has already worked out everything derivable; this page lays it out and offers five
 * forms, each saving through one use case. They are separate because the edits are separate
 * decisions with separate audit entries (PRD §7), and ordered the way a record is *read*.
 *
 * An archived record renders **fully read-only** (FR-8), so nothing invites an edit the use cases
 * would refuse anyway.
 */

import Link from "next/link";
import { readCustomer, type CustomerCardView } from "@/application/customers/read-customer";
import { readCertificateTypes } from "@/application/settings/read-certificate-types";
import { readCurrentSettings } from "@/application/settings/read-current-settings";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { balanceKind, type Settlement } from "@/domain/distribution/balance";
import type { DistributionRecord } from "@/domain/distribution/distributionRecord";
import { DomainError } from "@/domain/errors";
import { formatEuros } from "@/domain/money";
import type { CertificateTypeList } from "@/domain/policy/certificateTypes";
import type { AllowanceValues, Settings } from "@/domain/policy/settings";
import { de } from "@/i18n/de";
import { displayName, germanDate } from "@/i18n/format";
import { GROUP_STYLES, NOTE_ATTENTION_EDGE, PAYMENT_STANDING_STYLES } from "../../accents";
import { CampaignReminderField } from "../../campaign-reminder-field";
import { NoteAttentionField, NoteAttentionMark } from "../../note-attention";
import { FoldChevron } from "../../disclosure";
import { Confirmation } from "../../notice";
import { NoticeBoard } from "../../notice-board";
import { ARCHIVED } from "../archived-flag";
import { H1, SHELL } from "../../shell";
import { Stat } from "../../stat";
import { ArchiveControls } from "../archive-controls";
import { BlockControls } from "../block-controls";
import { customerDeps } from "../deps";
import { STATUS_CHROME, StateWord } from "../state-word";
import { formatCalendarDay } from "@/domain/calendarDay";
import { DetailsEditor } from "./details-editor";
import { NumberControl } from "./number-control";
import { HouseholdEditor } from "./household-editor";
import { NotesEditor } from "./notes-editor";
import { ReissueControls } from "./reissue-controls";
import { RenewalForm } from "./renewal-form";

/** The record shows data its own forms write, so it must never be served from a cache. */
export const dynamic = "force-dynamic";

/**
 * A label and its value as one fact. A `<p>`, not two stacked `<div>`s: split, a screen reader reads
 * "Kundennummer" and then "13" with nothing joining them (guide trap 2).
 *
 * The record's *one* inline idiom, and it carries no tile chrome: a **tile is a figure that drives a
 * decision**, everything else is a line. The colon stays — a stacked label needs no separator
 * because the line break is one, an inline label does.
 */
function Field({
  label,
  value,
  testId,
}: {
  label: string;
  value: string;
  testId?: string;
}): React.ReactElement {
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">{label}: </span>
      <span data-testid={testId} className="font-medium tabular-nums">
        {value}
      </span>
    </p>
  );
}

/**
 * A section of the record: one card, one form, one save. A card is what says where a form ends, on a
 * screen carrying five save buttons.
 *
 * The `<h2>` is written out inside `CardTitle`, which is a `div` — without it the record's heading
 * outline would collapse to its `h1` (guide trap 1).
 */
function Section({
  heading,
  mark,
  className,
  testId,
  children,
}: {
  heading: string;
  /** A glyph beside the heading, outside the `h2` so its accessible name stays the heading's. */
  mark?: React.ReactNode;
  className?: string;
  testId?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <Card data-testid={testId} className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <h2>{heading}</h2>
          {mark}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  );
}

function NotFound(): React.ReactElement {
  return (
    <main className={SHELL}>
      <h1 className={H1}>{de.customers.card.heading}</h1>
      <p className="max-w-prose">{de.customers.errors.notFound}</p>
    </main>
  );
}

/**
 * What an archived record says about itself. First on the page rather than a note further down: every
 * action below it is gone, and a reader has to know why before they look for one (US-10.4).
 */
function ArchivedBanner({
  archivedAt,
  reason,
}: {
  archivedAt: Date | null;
  reason: string | null;
}): React.ReactElement {
  return (
    // A real `<h2>`, so the most important element of this variant of the screen reaches the outline
    // (guide trap 1). `outline` weight rather than another grey fill: being archived is a state, not
    // an alarm.
    <Alert
      data-testid="archived-banner"
      className="border-foreground/30 ring-0 [&>div]:flex [&>div]:flex-col [&>div]:gap-2"
    >
      <AlertDescription>
        <h2 className="text-2xl font-bold text-foreground">{de.customers.archive.bannerHeading}</h2>
        <p data-testid="archived-reason" className="max-w-prose text-lg whitespace-pre-line">
          {/* The pair is written together and never cleared (US-10.2), so only a hand-edited row
              can arrive with one of them missing — and then the record says so rather than
              inventing one. */}
          {archivedAt === null || reason === null
            ? de.customers.archive.bannerNoReason
            : de.customers.archive.bannerDetail(germanDate(archivedAt), reason)}
        </p>
        <p className="max-w-prose">{de.customers.archive.bannerReadOnly}</p>
      </AlertDescription>
    </Alert>
  );
}

/** The household of an archived record: the same rows and the same figures, with nothing to type in. */
function HouseholdReadOnly({ view }: { view: CustomerCardView }): React.ReactElement {
  const { composition, household, allowance } = view;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label={de.customers.derived.grownUps}
          value={String(composition.grownUps)}
          testId="grown-ups"
        />
        <Stat
          label={de.customers.derived.children}
          value={String(composition.children)}
          testId="children"
        />
        {/* Third, ahead of the price, exactly as at the counter — the two screens state the same
            four figures in the same order, so a staff member reads one having learnt the other. */}
        <Stat label={de.customers.derived.eggs} value={String(allowance.eggs)} testId="eggs" />
        <Stat
          label={de.customers.derived.price}
          value={formatEuros(allowance.priceCents)}
          testId="price"
        />
      </div>
      {/* The same table as the editable variant, with the values as text — one shape for both, so
          an archived household is read the same way as an active one. A plain `<th scope="row">`
          rather than `Label`, which is `"use client"`: this half of the record is server-rendered
          and has no interactivity to pay a client boundary for. */}
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-10">{de.customers.new.memberNumberColumn}</TableHead>
            <TableHead>{de.customers.fields.firstName}</TableHead>
            <TableHead>{de.customers.fields.lastName}</TableHead>
            <TableHead>{de.customers.fields.birthDate}</TableHead>
            <TableHead className="whitespace-nowrap">{de.customers.record.ageColumn}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {household.map((member, index) => (
            // Two members can share a name and a birthdate, so the position is the only key there is.
            <TableRow key={index} data-testid="household-member" className="hover:bg-transparent">
              <TableCell className="text-muted-foreground tabular-nums">{index + 1}</TableCell>
              {/* Capped and cut for the same reason the register's name column is, and by the same
                  means — the ceiling on the inner box, the whole name on the `title`
                  (`docs/guideline/ui_styling_guide.md` §3). */}
              <TableCell>
                <span className="block max-w-48 truncate" title={member.firstName}>
                  {member.firstName}
                </span>
              </TableCell>
              <TableCell>
                <span className="block max-w-48 truncate" title={member.lastName}>
                  {member.lastName}
                </span>
              </TableCell>
              <TableCell className="tabular-nums">{germanDate(member.birthDate)}</TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">
                {de.customers.card.memberAge(member.age)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

/**
 * The hand-out history, newest first (US-16.5). Each row's price is the record's own, captured when
 * the hand-out was written: a policy change must not rewrite what was paid last March (US-05, FR-2).
 */
function History({
  records,
}: {
  records: ReadonlyArray<Settlement<DistributionRecord>>;
}): React.ReactElement {
  const words = de.customers.record;
  if (records.length === 0) {
    // An `Alert`, not a bare paragraph: a sentence where a table was expected reads like a table
    // that failed to load.
    return (
      <Alert role="status">
        <AlertDescription data-testid="history-empty" className="max-w-prose">
          {words.historyEmpty}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <>
      {/* One chrome in the table, and it is the payment's (US-29.8). "Erschienen: nein" stays a bare
          word: a no-show is not a debt, and a second badge in a table this small would be texture
          rather than emphasis. The mark that survived is the one a staff member is looking *for* —
          which hand-outs were paid short — and it never travels without its own word, so the table
          reads the same in greyscale and on paper. */}
      {/*
       * A box of its own, so the record is the same shape whether a household has three hand-outs or
       * three hundred: 130 rows — five years of the fortnightly cycle — took the opened record from
       * 1 536px to 6 457px. Not a performance problem (~19ms), so nothing paginates or virtualises,
       * and browser find still crosses the whole history.
       *
       * The scrollport is the `Table` primitive's *own* container, which is what `containerProps` is
       * for: a second wrapper would nest two overflow contexts, which is what made /kunden's sticky
       * header take three attempts (`docs/guideline/ui_styling_guide.md` §3).
       *
       * `tabIndex` is a requirement, not polish: a scrollable region that cannot take focus cannot be
       * scrolled by keyboard at all (WCAG 2.1.1), which is why it also needs a name. The print
       * overrides matter for the one occasion this goes on paper — an overflow box otherwise prints
       * only the visible slice.
       */}
      <Table
        containerClassName="max-h-[60vh] overflow-y-auto print:max-h-none print:overflow-visible"
        containerProps={{ tabIndex: 0, role: "region", "aria-label": words.historyRegionLabel }}
      >
        {/* `top-0`, not the `top-[52px]` /kunden uses: there the scrollport is the window and the sticky
            nav has to be cleared, here it is the container above and there is nothing to clear.
            `bg-card` and opaque, or the rows read through the header. */}
        <TableHeader className="sticky top-0 z-10 bg-card">
          <TableRow className="hover:bg-transparent">
            <TableHead>{words.historyColumns.date}</TableHead>
            <TableHead>{words.historyColumns.showedUp}</TableHead>
            {/* Gefordert then Gezahlt then Preis: the amount asked for is the only one of the three
                a payment can be judged against, so it stands immediately left of the payment, and
                the price — the week's own cost, which the balance offsets — closes the row. */}
            <TableHead>{words.historyColumns.asked}</TableHead>
            <TableHead>{words.historyColumns.paid}</TableHead>
            <TableHead>{words.historyColumns.price}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {records.map(({ record, askedCents, standing }) => (
            <TableRow key={record.id} data-testid="history-row">
              <TableCell className="tabular-nums">{germanDate(record.date)}</TableCell>
              <TableCell>{record.showedUp ? words.yes : words.no}</TableCell>
              {/* Neither amount is stored: what was asked for on a past day is replayed from the
                  balance of every earlier hand-out (`replayPayments`), which is exactly the figure
                  the counter had in front of it that morning. */}
              <TableCell data-testid="history-asked" className="tabular-nums">
                {record.free ? words.historyFree : formatEuros(askedCents)}
              </TableCell>
              <TableCell data-testid="history-paid" className="tabular-nums">
                {/* The amount first and the mark after it, wrapping rather than squeezing: the
                    figures down the column stay aligned with the Gefordert ones beside them, and
                    the mark's own text — a signed amount, or „genau“ — is what carries the meaning
                    at any width, the badge's tint only repeating it. */}
                <span className="flex flex-wrap items-center gap-2">
                  {formatEuros(record.paidCents)}
                  <Badge
                    variant="outline"
                    data-testid="history-standing"
                    className={PAYMENT_STANDING_STYLES[standing]}
                  >
                    {words.historyStanding(standing, record.paidCents - askedCents)}
                  </Badge>
                </span>
              </TableCell>
              <TableCell data-testid="history-price" className="tabular-nums">
                {formatEuros(record.priceCents)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="max-w-prose text-sm text-muted-foreground">{words.historyHint}</p>
    </>
  );
}

function CustomerRecord({
  view,
  settings,
  certificateTypes,
  justRegistered,
  justArchived,
}: {
  view: CustomerCardView;
  settings: Settings;
  /** The configured Nachweis-Arten, read on the server page (US-33.6). */
  certificateTypes: CertificateTypeList;
  /** Whether this record was arrived at straight from a registration — see `CustomerRecordPage`. */
  justRegistered: boolean;
  /** Whether the archive control on this record was what brought the page back — same mechanism. */
  justArchived: boolean;
}): React.ReactElement {
  const { customer, group, household, cardNumber, nextCardNumber, numberChoices } = view;
  const { details } = customer;
  const archived = customer.status === "ARCHIVED";
  const words = de.customers.record;
  // What the household editor derives its live figures from, and nothing more — the quota bears on
  // neither what a household pays nor what it is handed. The egg rule travels with the prices
  // because the preview derives both through the domain, never in the browser.
  const policy: AllowanceValues = {
    pricePerGrownUp: settings.pricePerGrownUp,
    pricePerChild: settings.pricePerChild,
    priceCap: settings.priceCap,
    eggRule: settings.eggRule,
  };

  return (
    // Eight write controls stand on this record, each holding its own last answer. The board keeps
    // them to one at a time: the answer to the last thing asked (`notice-board.tsx`).
    <NoticeBoard>
      <main className={SHELL}>
        {/*
         * **The `h1` is the household, not the screen**: the nav bar already says which section you
         * are in, and the one thing this page has that no other has is *which household*. The status
         * and group are badges beside it, from /kunden's chrome table.
         *
         * The heading row stays *outside* a card, as it does on all seven screens
         * (`docs/guideline/ui_styling_guide.md` §2): a heading needs no boundary, the facts under it
         * do. `customer-status` keeps its exact text in a span the badge wraps rather than replaces.
         */}
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className={`${H1} break-words`}>{displayName(details)}</h1>
            {/* The number and the week it collects in, on one badge (US-31.7, R-27). Reading „37“
              and knowing „Rot“ without looking anything up is the whole point of DF's rule, and the
              two are read off each other only where they are shown together — which is how the list
              row already shows them, in neighbouring columns. The tile below still states the number
              on its own, labelled, because that is the figure staff copy onto a card.

              `variant="outline"`, as on /kunden and /karten-neuausstellung. Without it the badge
              takes the `default` variant — `bg-primary text-primary-foreground` — and
              `GROUP_STYLES` then overrides only the *background*, leaving white text on a 10%
              tint. The colour word is the datum here (guide rule 9), so it has to be legible;
              `outline` sets `text-foreground` and lets the tint be the tint. */}
            <Badge
              variant="outline"
              className={GROUP_STYLES[group]}
              data-testid="record-number-group"
            >
              {words.numberAndGroup(customer.customerNumber, de.customers.groups[group])}
            </Badge>
            <StateWord
              word={de.customers.status[customer.status]}
              testId="customer-status"
              chrome={STATUS_CHROME[customer.status]}
            />
          </div>
          {/* The guide's stated exception to "no back-links": this one names a *record* — this
            household's printed card — which the nav bar cannot say. It belongs in the header
            row rather than stranded under the danger zone.

            `ghost`, because it only navigates; the record's borders are spent on the eight controls
            below that write. The header's `justify-between` has already pushed it clear of the name
            and the badges, which is the separation a borderless control needs to read as one. */}
          <Button variant="ghost" asChild>
            <Link href={`/kunden/${customer.id}/karte`} data-testid="card-view-link">
              {de.customers.card.cardViewLink}
            </Link>
          </Button>
        </header>

        {/* Above the identity card rather than in the banner slot the archived and blocked notices
          share below it. Those two are facts about the household, and they belong beside the rest of
          what the record knows; this is feedback about the act that just happened, and it is read
          once and never again. A staff member who has pressed "Aufnehmen" is asking "did that
          work?", so it answers before the screen starts stating numbers.

          It is deliberately not a heading, so the record still announces as `h1` → the sections'
          `h2`s (`docs/guideline/ui_styling_guide.md` §9); the `role="status"` inside `Confirmation` is
          what carries it to a screen reader. */}
        {justRegistered ? (
          <Confirmation text={de.customers.new.saved} testId="registration-confirmation" />
        ) : null}

        {/* The same slot, for the write at the other end of a household's life. Two sentences say
            the outcome here — this one and the archived banner below — and they are not a repetition:
            this one is the answer to a click and names the number that just came free, and that one
            is a standing fact about the household that will be there in a year. The control that
            asked is 2 200px below both, which is why the archive navigates rather than confirming in
            place (`archived-flag.ts`). */}
        {justArchived ? (
          <Confirmation text={de.customers.archive.saved} testId="archive-saved" />
        ) : null}

        {/* Who this household is, in a card of its own — the counter's customer card and the printed
          card's header, one rank down at 24px against their 36 and 48.
          It was once a 14px muted line under the name, modelled on the counter's subtitle of the
          day; the counter moved and the line did not, so the same two facts were 36px on one screen
          and body text on the other.

          It gets a ring for the reason every other block on this page has one: `--background` and
          `--card` are the same white, so a `Card` is *only* its ring, and a run of label/value
          pairs with no ring has nothing at all saying where it begins and ends. Bare, it read as
          lost between the heading and the first section. The `h1` above needs no such boundary —
          a heading is its own — which is why the card starts here rather than wrapping both: this
          screen must not become the only one whose heading sits inside a card.

          No `CardTitle`, deliberately. §4.2b dissolved "Stammdaten" as a section on the argument
          that these facts read better without a heading over them, and that still holds; what came
          back is a boundary, not the section — and one container, not the four grey boxes that
          decision actually removed.

          Two tiles and not three: the registration date was tried as a peer and, being the longest
          string, came out the widest and boldest thing in the row — the least-read fact drawing the
          eye first. It is a line below instead, which also makes this pair exactly the pair the
          counter states. The household's start is their *first* card, not the one they hold: a card
          replaced after a loss must not read as a later registration date (US-10.1). */}
        <Card>
          <CardContent className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat
                label={de.customers.fields.customerNumber}
                value={String(customer.customerNumber)}
                testId="customer-number"
                valueClassName="text-2xl"
              />
              <Stat
                label={de.customers.fields.cardNumber}
                value={cardNumber}
                testId="card-number"
                valueClassName="text-2xl"
              />
            </div>
            <Field
              label={de.customers.card.registered}
              value={germanDate(customer.registeredOn)}
              testId="registered-on"
            />
            {/* Shown only when there is something to see. A zero would be one more number to read
              past on every record, and it says nothing an archiving decision could rest on — which
              is also why it stays a line while the two facts above it are tiles: it is the
              exception, and it should not look like one more thing every household has. */}
            {view.consecutiveNoShows === 0 ? null : (
              <Field
                label={de.customers.derived.noShows}
                value={de.customers.derived.noShowsValue(view.consecutiveNoShows)}
                testId="no-shows"
              />
            )}
          </CardContent>
        </Card>

        {archived ? (
          <ArchivedBanner archivedAt={customer.archivedAt} reason={customer.archiveReason} />
        ) : null}

        {/* The fact belongs where states are stated; the control stays behind the heading that says
          it is irreversible. It was 2 609px below the status it explains — the same split /kunden
          and the counter already make, arriving on the screen you go to to find out what happened. */}
        {customer.status === "BLOCKED" ? (
          <Alert variant="destructive">
            <AlertDescription className="max-w-prose whitespace-pre-line">
              <span className="text-sm">{de.customers.block.currentReason}: </span>
              <span data-testid="block-reason-current" className="font-medium">
                {customer.blockReason}
              </span>
            </AlertDescription>
          </Alert>
        ) : null}

        {/* With the household's states rather than in a section: like them it is read before anything
          is edited, and correcting a tick here spares a trip to the counter (US-40.7). An archived
          household gets `null` from the use case. */}
        {view.campaignReminder === null ? null : (
          <CampaignReminderField
            reminderId={view.campaignReminder.reminderId}
            customerId={customer.id}
            name={view.campaignReminder.name}
            received={view.campaignReminder.received}
          />
        )}

        {/*
         * Ordered the way a record is *read*, not the order it is written — DF's own choice. The
         * paper order put the least-read section 480px above the most-read one, and the certificate
         * and note, which both exist for the counter, below 2 100px.
         */}
        <Section heading={de.customers.card.householdHeading}>
          {archived ? (
            <HouseholdReadOnly view={view} />
          ) : (
            <HouseholdEditor
              customerId={customer.id}
              // Who the record is about, in a row's shape: the editor locks the row that says this,
              // because that is the row the save requires (`createHouseholdMembers`).
              customer={{
                firstName: details.firstName,
                lastName: details.lastName,
                birthDate: formatCalendarDay(details.birthDate),
              }}
              members={household.map((member) => ({
                firstName: member.firstName,
                lastName: member.lastName,
                birthDate: formatCalendarDay(member.birthDate),
              }))}
              today={view.today}
              policy={policy}
            />
          )}
        </Section>

        <Section heading={de.customers.card.certificateHeading}>
          <p>
            {details.certificate.type} — {de.customers.card.validUntil}{" "}
            {germanDate(details.certificate.validUntil)}
          </p>
          <Field
            label={de.customers.card.reminderCount}
            value={String(customer.reminderCount)}
            testId="reminder-count"
          />
          {archived ? null : (
            <RenewalForm customerId={customer.id} certificateTypes={certificateTypes} />
          )}
        </Section>

        <Section
          heading={words.notesHeading}
          testId="notes-section"
          className={view.noteAttention === true ? NOTE_ATTENTION_EDGE : undefined}
          mark={
            view.noteAttention === true ? (
              <NoteAttentionMark customerNumber={customer.customerNumber} />
            ) : undefined
          }
        >
          {view.noteAttention === null ? (
            <p data-testid="notes-text" className="max-w-prose whitespace-pre-line">
              {details.notes === "" ? words.notesEmpty : details.notes}
            </p>
          ) : (
            <>
              <NotesEditor customerId={customer.id} notes={details.notes} />
              <NoteAttentionField customerId={customer.id} on={view.noteAttention} />
            </>
          )}
        </Section>

        <Section heading={words.detailsHeading}>
          {archived ? (
            <>
              <Field label={de.customers.fields.birthDate} value={germanDate(details.birthDate)} />
              <p>
                {details.address.street} {details.address.houseNumber}
              </p>
              <p>
                {details.address.zip} {details.address.city}
              </p>
            </>
          ) : (
            <DetailsEditor
              customerId={customer.id}
              details={{
                firstName: details.firstName,
                lastName: details.lastName,
                // ISO on the server: read in the browser's zone, a midnight-UTC day lands on the
                // day before.
                birthDate: formatCalendarDay(details.birthDate),
                street: details.address.street,
                houseNumber: details.address.houseNumber,
                zip: details.address.zip,
                city: details.address.city,
              }}
            />
          )}
        </Section>

        {/* One section where „Gruppe“ and „Kundennummer“ were two, in the position „Gruppe“ held
          (US-31.7). They are two halves of one sentence — which week, and which number in it —
          because the number is what says which week a household collects (US-31). Moving a
          household between the weeks is moving them to a number of the other parity, so there is
          one act here and one card printed by it.

          A section rather than a control in „Aktionen mit Folgen“: it is an administrative decision
          about the register, taken for DF's sake, and it takes nothing away from the household. What
          it borrows from the danger zone is only the confirmation, because it prints a card
          (US-30.7).

          This is the *only* place a number can be changed — the list, the counter and the card view
          offer nothing — so an archived household reads both as facts. They hold no slot to move out
          of, which is also why `numberChoices` is empty for them and there is no control to render;
          their group is still the one their old number names, which is what their cards were printed
          for. */}
        <Section heading={de.customers.numberChange.heading}>
          {archived ? (
            <>
              <Field label={de.customers.fields.group} value={de.customers.groups[group]} />
              <Field
                label={de.customers.fields.customerNumber}
                value={String(customer.customerNumber)}
              />
            </>
          ) : (
            <NumberControl
              customerId={customer.id}
              customerNumber={customer.customerNumber}
              groupCounts={view.groupCounts}
              choices={numberChoices}
            />
          )}
        </Section>

        {/* A disclosure, per DF: on a two-year-old record this is fifty rows of something consulted
          only when a visit is disputed, and nothing in the suite reaches it (§3.12), so unlike the
          archive search it can genuinely be closed. */}
        <Card>
          <details className="group">
            {/* `history-open`, the same name the three disclosures in the danger zone carry — the
              record holds four `<summary>`s and this is the only one that had nothing to be
              addressed by. */}
            <summary
              data-testid="history-open"
              className="cursor-pointer list-none [&::-webkit-details-marker]:hidden"
            >
              <CardHeader>
                <CardTitle>
                  <h2>{words.historyHeading}</h2>
                </CardTitle>
                {/* Two facts about the history, in the house pattern for one: the same slot, class
                  and position as `customer-list-count` on /kunden. The count is stated at zero too —
                  "Noch keine Ausgabe erfasst" rather than a bare 0 — so a household with no history
                  says so with the fold left shut, and a count that failed to load cannot pass for an
                  empty one.

                  The balance goes here and **not** into a fifth tile beside Erwachsene, Kinder, Eier
                  and Preis (US-29.8): those four are properties of the household, true of them
                  today, while a balance is a property of what has *happened* to the household — the
                  sum of the very rows this fold holds. It is written exactly as the counter writes
                  it, signed, `balanceKind` having read the sign once in the domain. It takes no tint
                  here: this is an inline label/value line and not a `Stat`, and a coloured ground
                  behind one line of a card header reads as a badge rather than as a fact — the sign
                  carries it on its own. An archived household shows it unchanged: there is no
                  written-off state. */}
                <CardAction className="flex items-center gap-3 text-right text-sm text-muted-foreground">
                  <div>
                    <p data-testid="history-count">{words.historyCount(view.history.length)}</p>
                    <p>
                      {`${de.customers.derived.balance}: `}
                      <span data-testid="record-balance" className="font-medium text-foreground">
                        {de.customers.derived.balanceValue(
                          balanceKind(view.balanceCents),
                          view.balanceCents,
                        )}
                      </span>
                    </p>
                  </div>
                  <FoldChevron />
                </CardAction>
              </CardHeader>
            </summary>
            <CardContent className="mt-6 flex flex-col gap-4">
              <History records={view.history} />
            </CardContent>
          </details>
        </Card>

        {/* Every irreversible action on one household, together and behind a heading that says what
          they are — so none of them is a stray click away from the household editor (PRD §6). Each
          keeps its own confirmation. An archived household is offered none of the three: there is no
          way back out of ARCHIVED, they hold no slot and they are issued no card. */}
        {archived ? null : (
          <Section heading={words.dangerHeading}>
            {/* One card holds the section already, so the inner frame goes: it was one more bordered
              box on a screen whose only bordered things were 22 hairlines. The three `<h3>`s stay —
              they are what says which control is which. */}
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <h3 className="text-lg font-semibold">{de.customers.reissue.heading}</h3>
                <ReissueControls
                  customerId={customer.id}
                  cardNumber={cardNumber}
                  nextCardNumber={nextCardNumber}
                />
              </div>

              <div className="flex flex-col gap-3">
                <h3 className="text-lg font-semibold">{de.customers.block.heading}</h3>
                {/* The reason is stated once, under the header — duplicating it here would make
                  `block-reason-current` strict-mode-ambiguous as well as saying it twice. */}
                <BlockControls
                  customerId={customer.id}
                  status={customer.status}
                  blockReason={customer.blockReason}
                />
              </div>

              <div className="flex flex-col gap-3">
                <h3 className="text-lg font-semibold">{de.customers.archive.heading}</h3>
                <ArchiveControls
                  customerId={customer.id}
                  customerNumber={customer.customerNumber}
                  status={customer.status}
                  returnTo={`/kunden/${customer.id}`}
                />
              </div>
            </div>
          </Section>
        )}
      </main>
    </NoticeBoard>
  );
}

export default async function CustomerRecordPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  /**
   * `aufgenommen=1` is set by the two actions that register a household, both of which redirect here
   * with nothing else to hand over. A param rather than a cookie: one boolean, honest about how the
   * page was reached, and a server component cannot clear a cookie it has read.
   *
   * Reloading that URL therefore confirms again — the price of the simplest thing that works, paid by
   * an act nobody repeats.
   */
  searchParams: Promise<{ aufgenommen?: string | string[]; [ARCHIVED]?: string | string[] }>;
}): Promise<React.ReactElement> {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  // A URL is typed as easily as clicked, so a non-numeric id gets the same answer as one nobody
  // holds: there is no such customer.
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return <NotFound />;
  }

  // Only the reads are guarded: React renders the component after this function returns, so a `try`
  // around the JSX would catch nothing. The settings are read here because the household editor
  // derives its figures in the browser; `readCustomer` already fails on an unseeded database.
  let view: CustomerCardView;
  let settings: Settings;
  let certificateTypes: CertificateTypeList;
  try {
    [view, settings, certificateTypes] = await Promise.all([
      readCustomer(customerDeps, numericId),
      readCurrentSettings(customerDeps),
      readCertificateTypes(customerDeps),
    ]);
  } catch (error: unknown) {
    if (error instanceof DomainError && error.code === "CustomerNotFound") {
      return <NotFound />;
    }
    throw error;
  }

  return (
    <CustomerRecord
      view={view}
      settings={settings}
      certificateTypes={certificateTypes}
      justRegistered={query.aufgenommen === "1"}
      justArchived={query[ARCHIVED] === "1"}
    />
  );
}
