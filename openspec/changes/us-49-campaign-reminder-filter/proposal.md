# Proposal

## Why

While a campaign reminder such as „Weihnachtstüte" is on, staff can see how far it has got („38 von
214 abgehakt") but not **who** is still missing: the only way to find out is to open record after
record. Before the campaign ends, the office wants the households not yet ticked off as a list, so
they can be told or looked out for at the next afternoon.

## What Changes

Today „Kunden verwalten" (`/kunden`) filters the register by search, status, group, certificate
state, the numbers of grown-ups and children, the day of the latest hand-out and the day a
certificate ends. The campaign reminder appears nowhere on it; its checkbox lives at the counter and
in the record, and its progress in the settings.

- While a reminder is on, the filters gain one more select, labelled with the reminder's name,
  offering „Alle", „abgehakt" and „nicht abgehakt". While none is on, the select is not shown.
- Either state lists only the households taking part — active and blocked — so the two lists are
  exactly the settings' x and y − x. Archived households are never listed by it.
- The filter lives in the link like every other one, is named in „Gefiltert: …" and in the empty
  message as „<Name>: abgehakt" / „<Name>: nicht abgehakt", and is cleared by „Filter
  zurücksetzen". A link carrying it while no reminder is on filters nothing.
- **This deliberately overrules a US-40 non-goal**: `tasks/prd-us-40-campaign-reminder.md` ruled
  out „a list of outstanding households" (D8). The filter is that list, asked for now; it is reached
  from the customer list only and still adds nothing to „Zu erledigen" or „Übersichten".

**Non-goals**

- No column for the reminder in the list, and no tick from the list: ticking stays at the counter
  and in the record.
- No row in „Zu erledigen", no tile under „Übersichten", no badge.
- No reminder id in the link: a link always means the reminder on now, even after one was deleted
  and another created.
- No change to the progress in the settings, to the counter, to serving or to the audit log — the
  filter is a read.

**Users affected:** the office, reading the list between afternoons. The counter is unchanged.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `customer-list`: a new filter by the campaign reminder, and its place among the filters that
  combine, the link and the filter line.
- `campaign-reminders`: the requirement that the reminder is independent of everything else gains
  that the customer list can be filtered by it.

## Impact

- `src/application/customers/list-customers.ts` — a new input and the reminder's name in the view;
  its deps gain the campaign reminder repository (read only).
- `src/app/kunden/page.tsx`, `src/i18n/de.ts` — the select, the URL parameter, the clause.
- `tests/e2e/campaign-reminder.spec.ts` — the isolated register that may switch a reminder on.
- `docs/handout/betriebsanleitung.md` — „Die Kundenliste filtern" and „Aktionserinnerung".
- No schema change, no new port method, no new dependency.
