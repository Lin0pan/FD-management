/**
 * The settings screen: reads the values in force and the version history, then renders them. No rules
 * — `readCurrentSettings` answers what is in force, `saveSettings` writes
 * (`tasks/prd-us-14-configure-business-rules.md` §US-14.4).
 */

import { readLastBackup } from "@/application/backup/read-last-backup";
import { readRestoreStatus } from "@/application/backup/read-restore-status";
import { readCampaignReminder } from "@/application/campaign/read-campaign-reminder";
import {
  listSettingsVersions,
  type SettingsVersionEntry,
} from "@/application/settings/list-settings-versions";
import { readCertificateTypes } from "@/application/settings/read-certificate-types";
import { readCurrentSettings } from "@/application/settings/read-current-settings";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DomainError } from "@/domain/errors";
import { type Cents, formatEuros } from "@/domain/money";
import type { EggRule, EggRuleRowChange } from "@/domain/policy/eggs";
import type { Settings } from "@/domain/policy/settings";
import type { SettingsChange } from "@/domain/policy/settings-diff";
import { de } from "@/i18n/de";
import { germanDate, germanDateTime, germanDayOf } from "@/i18n/format";
import { FoldChevron } from "../disclosure";
import { H1, SHELL } from "../shell";
import { BackupPanel } from "./backup-panel";
import { CampaignReminderPanel } from "./campaign-reminder-panel";
import { CertificateTypeTable } from "./certificate-type-table";
import { backupDeps, campaignReminderDeps, settingsDeps } from "./deps";
import { SettingsForm } from "./settings-form";

/** Settings change through the form, so the page must never be served from a build-time cache. */
export const dynamic = "force-dynamic";

/**
 * One changed field in the words the form uses for it. Exhaustive over `SettingsChange`, which is why
 * the domain hands back typed values rather than strings: a field added to `Settings` without a line
 * here fails to compile rather than printing `[object Object]` into the history.
 */
function describeChange(change: SettingsChange): string {
  const { change: sentence } = de.settings.history;
  switch (change.field) {
    case "quotaN":
      return sentence(de.settings.fields.quotaN, String(change.from), String(change.to));
    case "pricePerGrownUp":
    case "pricePerChild":
      return sentence(
        de.settings.fields[change.field],
        formatEuros(change.from),
        formatEuros(change.to),
      );
    case "priceCap":
      return sentence(
        de.settings.fields.priceCap,
        describeCap(change.from),
        describeCap(change.to),
      );
    case "eggRule":
      // The one change without a `from` and a `to`: a rule is a list, and `from → to` would print
      // both rules in full. The rows arrive in threshold order and are joined as they are.
      return de.settings.history.rowChanges(
        de.settings.fields.eggRule,
        change.rows.map(describeEggRuleRow),
      );
  }
}

/** One row of an egg-rule change, in the words of the kind of change it is. */
function describeEggRuleRow(row: EggRuleRowChange): string {
  const words = de.settings.eggs;
  switch (row.kind) {
    case "added":
      return words.rowAdded(row.minPersons, row.eggs);
    case "removed":
      return words.rowRemoved(row.minPersons, row.eggs);
    case "changed":
      return words.rowChanged(row.minPersons, row.from, row.to);
  }
}

/**
 * The whole rule in one clause — the one place a rule is printed whole, a superseded version stating
 * only the rows that *moved*. The empty branch is {@link describeCap}'s argument again: „keine Eier“
 * and „0 Eier ab 1 Person“ are two different configurations.
 */
function describeEggRule(rule: EggRule): string {
  return rule.length === 0
    ? de.settings.eggs.none
    : rule.map((row) => de.settings.eggs.row(row.minPersons, row.eggs)).join(" · ");
}

/**
 * One side of a cap change. **Branching on `null` before formatting is the point**: `formatEuros(0)`
 * is `0,00 €`, so a missing branch would print free-for-everyone where DF had removed the cap.
 */
function describeCap(cap: Cents | null): string {
  return cap === null ? de.settings.prices.noCap : formatEuros(cap);
}

/** Every value, for the one version that is worth reading in full: the one in force. */
function FullValues({ settings }: { settings: Settings }): React.ReactElement {
  return (
    <>
      <span className="block text-muted-foreground">
        {de.settings.fields.quotaN}: {settings.quotaN}
      </span>
      <span className="block text-muted-foreground">
        {de.settings.fields.pricePerGrownUp}: {formatEuros(settings.pricePerGrownUp)} ·{" "}
        {de.settings.fields.pricePerChild}: {formatEuros(settings.pricePerChild)} ·{" "}
        {/* Through the same `describeCap` the history uses, so „kein Maximalpreis“ is one phrase in
          one place and a version without a cap cannot read as a cap of 0,00 €. */}
        {de.settings.fields.priceCap}: {describeCap(settings.priceCap)}
      </span>
      {/* A line of its own, because it is the one value here that is a list: joined onto the row
        above it, a rule of three steps would read as a fourth and a fifth value of the version. */}
      <span className="block text-muted-foreground">
        {de.settings.fields.eggRule}: {describeEggRule(settings.eggRule)}
      </span>
    </>
  );
}

function VersionEntry({
  entry,
  inForce,
}: {
  entry: SettingsVersionEntry;
  inForce: boolean;
}): React.ReactElement {
  const words = de.settings.history;
  const date = germanDate(entry.version.recordedAt);

  // "Geändert am" would be a lie on the oldest version: nothing preceded it to change.
  const stamp = entry.kind === "initial" ? date : `${words.recordedAt} ${date}`;

  if (inForce) {
    return (
      <li data-testid="settings-version" className="flex flex-col gap-0.5 py-2 text-sm">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          {stamp}
          <Badge data-testid="settings-version-current">{words.current}</Badge>
        </span>
        <FullValues settings={entry.version.settings} />
      </li>
    );
  }

  // Everything else is a log line: the date and what moved, on **one** line. Forty versions of two
  // lines each would still be three screens.
  return (
    <li
      data-testid="settings-version"
      className="flex flex-wrap items-baseline gap-x-2 py-1.5 text-sm"
    >
      <span className="font-medium whitespace-nowrap">{stamp}</span>
      <span className="text-muted-foreground">
        {entry.kind === "initial"
          ? words.initial
          : entry.changes.length === 0
            ? // Two identical saves are possible, and a version with nothing beside it would read as
              // a rendering fault. The record says so instead.
              words.noChange
            : entry.changes.map(describeChange).join(" · ")}
      </span>
    </li>
  );
}

/**
 * The history: one line per version stating only what moved, behind a fold that starts closed.
 *
 * A diff rather than §4.2e's table of eight columns, which would still ask the reader to compare
 * cells down a column. The fold is the record's own `<details>`, for its reason: this is consulted
 * after a disagreement about a price, not during the work the rest of the screen is for.
 */
function VersionHistory({
  entries,
  now,
}: {
  entries: ReadonlyArray<SettingsVersionEntry>;
  now: Date;
}): React.ReactElement {
  const words = de.settings.history;

  // Newest first, so the first version already recorded is the one in force — `resolveSettingsAt`'s
  // rule read off an ordered list. A row stamped in the future can only come from a clock skew or a
  // hand-edited database, and the label must not then contradict the form above it.
  const inForce = entries.find((entry) => entry.version.recordedAt <= now);

  // What the summary answers with the fold shut. A lone version was never changed, so it is dated as
  // what it is.
  const newest = entries.at(0);
  const stamp =
    newest === undefined
      ? undefined
      : entries.length === 1
        ? words.created(germanDate(newest.version.recordedAt))
        : words.lastChange(germanDate(newest.version.recordedAt));

  return (
    <Card>
      <details className="group">
        <summary
          data-testid="settings-history-open"
          className="cursor-pointer list-none [&::-webkit-details-marker]:hidden"
        >
          <CardHeader>
            <CardTitle>
              <h2>{words.heading}</h2>
            </CardTitle>
            {/* The same slot, class and position as `history-count` on the customer record, and
              stated at zero in words for the same reason: a count that failed to load must not be
              able to pass for an empty history.

              The chevron shares the slot because that is where the eye already is — the count and
              the stamp are what the fold answers with it shut. It stays *outside* the testid's own
              text, which two specs read. */}
            <CardAction
              data-testid="settings-history-count"
              className="flex items-center gap-3 text-sm text-muted-foreground"
            >
              <span>
                {words.count(entries.length)}
                {stamp === undefined ? null : ` · ${stamp}`}
              </span>
              <FoldChevron />
            </CardAction>
          </CardHeader>
        </summary>
        <CardContent className="mt-6">
          {entries.length === 0 ? (
            <p className="text-muted-foreground">{words.empty}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {entries.map((entry, index) => (
                <VersionEntry
                  // Two versions can share an instant, so the position disambiguates the key.
                  key={`${entry.version.recordedAt.toISOString()}-${index}`}
                  entry={entry}
                  inForce={entry === inForce}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </details>
    </Card>
  );
}

export default async function SettingsPage(): Promise<React.ReactElement> {
  const now = settingsDeps.clock.now();

  let current: Settings;
  try {
    current = await readCurrentSettings(settingsDeps);
  } catch (error: unknown) {
    if (error instanceof DomainError && error.code === "NoSettingsInForce") {
      return (
        // Still a dead end: giving this state the form so it can bootstrap itself is §4.2f, a change
        // to what the screen does rather than how it looks.
        <main className={SHELL}>
          <h1 className={H1}>{de.settings.heading}</h1>
          <p className="max-w-prose text-muted-foreground">{de.settings.errors.noSettings}</p>
        </main>
      );
    }
    throw error;
  }

  const history = await listSettingsVersions(settingsDeps);
  const certificateTypes = await readCertificateTypes(settingsDeps);
  const campaignReminder = await readCampaignReminder(campaignReminderDeps);
  const lastBackup = await readLastBackup(backupDeps);
  const restore = await readRestoreStatus(backupDeps);

  return (
    <main className={SHELL}>
      <header className="flex flex-col gap-2">
        <h1 className={H1}>{de.settings.heading}</h1>
        <p className="max-w-prose text-muted-foreground">{de.settings.intro}</p>
      </header>
      <SettingsForm settings={current} />
      <VersionHistory entries={history} now={now} />
      {/* Below the history and behind a rule, because the policy form and its history are one thing
          and this is a second: its own `<form>` with a save of its own, which appends no
          `SettingsVersion` (ADR-019). Stacked in the cards' own `gap-6` rhythm it read as a fifth
          section of the form above, and „Speichern“ as the button that saved it too.

          The heading stands under the rule rather than in the card, so the two are one chapter mark:
          a hairline centred in whitespace between two ringed cards belongs to neither, and tightened
          against the card below it only doubles that card's own top edge. */}
      <section
        aria-labelledby="certificate-types-heading"
        className="mt-8 flex flex-col gap-4 border-t pt-8"
      >
        <h2 id="certificate-types-heading" className="text-2xl font-bold">
          {de.settings.certificateTypes.heading}
        </h2>
        <CertificateTypeTable types={certificateTypes} />
      </section>
      {/* A third chapter on the same terms: its own forms, no `SettingsVersion` (US-40). */}
      <section
        aria-labelledby="campaign-reminder-heading"
        className="mt-8 flex flex-col gap-4 border-t pt-8"
      >
        <h2 id="campaign-reminder-heading" className="text-2xl font-bold">
          {de.settings.campaignReminder.heading}
        </h2>
        <CampaignReminderPanel
          reminder={
            campaignReminder === null
              ? null
              : {
                  id: campaignReminder.id,
                  name: campaignReminder.name,
                  // An instant, so its day is read in Berlin (`germanDayOf`).
                  since: germanDayOf(campaignReminder.startedAt),
                  received: campaignReminder.received,
                  total: campaignReminder.total,
                }
          }
        />
      </section>
      {/* A fourth chapter: it writes nothing a setting reads. Last, since it is the rarest. */}
      {/* `id` is the start page's link target (US-48.8). */}
      <section
        id="datensicherung"
        aria-labelledby="backup-heading"
        className="mt-8 flex flex-col gap-4 border-t pt-8"
      >
        <h2 id="backup-heading" className="text-2xl font-bold">
          {de.settings.backup.heading}
        </h2>
        <BackupPanel
          lastBackup={lastBackup === null ? null : germanDateTime(lastBackup)}
          waiting={restore.staged ? { failure: restore.failure?.code ?? null } : null}
        />
      </section>
    </main>
  );
}
