# Design

## Context

`listCustomers` (`src/application/customers/list-customers.ts`) sends status, search and the
certificate end to SQL and narrows the rest — group, counts, latest hand-out — in memory after the
rows come back; the register is bounded by the quota, so that costs nothing (chapter 9's log notes
the same). `/kunden/page.tsx` is a plain GET form: a Zod object reads the German query parameters,
`activeFilters` builds the clauses `filterSummary` and `empty.filtered` share, and „Filter
zurücksetzen" is a document navigation to `/kunden`.

The campaign reminder already has every read this needs: `CampaignReminderRepository.findActive()`
and `receivedCustomerIds(reminderId)`, which includes ticks left on households archived since.
`campaignProgress` in `src/domain/campaign/campaignReminder.ts` decides who counts towards
„x von y abgehakt" with an inline `status !== "ARCHIVED"`.

## Goals / Non-Goals

**Goals:**

- One definition of „takes part" read by both the settings' progress and the list filter, so the
  two can never disagree about x and y − x.
- No port, schema or adapter change.

**Non-Goals:**

- No SQL for the filter; no join of ticks into `CustomerRepository.list`.
- No change to how the count dropdowns, the day fields or the canonical-URL redirect work.

## Decisions

### D1 — While no reminder is on, the select is not rendered

**Chosen:** the form leaves the control out entirely. **Beat:** a disabled select, or one reading
„keine Aktionserinnerung" as the counter does. A control that cannot narrow anything is clutter on a
screen DF already find dense, and the customer record also shows nothing in that state. The counter
says „keine Aktionserinnerung" because staff there are checking a household; nobody filters for an
absence.

### D2 — A native select with three options; `aktion=abgehakt|offen`

**Chosen:** `<select name="aktion">` with „Alle" (empty value), „abgehakt" (`abgehakt`) and „nicht
abgehakt" (`offen`), styled with `FILTER_SELECT` like „Status" and „Gruppe". **Beat:** a checkbox
„nur nicht abgehakte" (cannot ask for the ticked ones, which DF use to check a doubt), and radio
buttons (a second control shape in a row of selects). The parameter is `aktion`, not
`erinnerung`, which would collide with the certificate reminders (US-06). An unreadable value falls
back to not set via `.catch(undefined)`, like every other parameter.

### D3 — The label is DF's name for the reminder

**Chosen:** the label reads e.g. „Weihnachtstüte", the word on every checkbox. **Beat:**
„Aktionserinnerung", the settings section's name, which counter staff rarely see. The clause is
`<name>: abgehakt`, shaped like `Gruppe: Blau`. The name can be 40 characters. Wherever the grid has
more than one column the label is cut to one line, with the whole name as its `title` and its
accessible name; on a phone's single column it wraps. **Revised during apply:** the first plan let it
wrap everywhere, and `playwright-cli` showed a 40-character name pushing the select 20 px below the
rest of its row at `lg`. The whole name still stands in „Gefiltert: …".

### D4 — „Takes part" is a domain predicate shared with the progress

**Chosen:** `src/domain/campaign/campaignReminder.ts` gains `takesPart(status)` (active and blocked
do, archived does not) and `matchesCampaignReminderFilter(filter, household, receivedIds)`, which
is false for a household not taking part in either state. `campaignProgress` is refactored onto
`takesPart` first, in a commit of its own, with its tests unchanged. **Beat:** repeating
`status !== "ARCHIVED"` in `listCustomers`, which would be a second statement of who is counted —
the drift that would make „2 von 5 abgehakt" and a list of 4 disagree. **Beat too:** letting the
filter follow „Archivierte Haushalte anzeigen": an archived household takes no part and shows no
checkbox anywhere (`campaign-reminders`), so a leftover tick is not „abgehakt".

### D5 — Narrowed in `listCustomers`, from `receivedCustomerIds`

**Chosen:** `ListCustomersInput` gains `campaignReminder?: "TICKED" | "UNTICKED"`;
`ListCustomersDeps` gains `campaignReminders: Pick<CampaignReminderRepository, "findActive" |
"receivedCustomerIds">`, which `customerDeps` already holds. The use case reads the active reminder
alongside its other reads; with one on and the filter set, it keeps the rows
`matchesCampaignReminderFilter` accepts. `CustomerListView` gains `campaignReminder: { name } |
null` — always the reminder on now, whether or not the list is filtered by it — so the page knows
whether to render the select and what to call it. **Beat:** a `CustomerListQuery` field and a SQL
join: the store would need the reminder's id and a second statement of „takes part", for a register
of ~240 rows; and the group, counts and latest hand-out already set the precedent.

### D6 — No reminder id in the link

**Chosen:** the link carries the state only, and is read against the reminder on at the time.
**Beat:** `aktion=offen&id=7`, refusing a stale id. A link kept across deleting one reminder and
creating the next is rare, the clause names the reminder it was read against, and the id would be a
detail staff can neither read nor correct. While none is on, the use case ignores the input and
the page names no clause (spec: „The reminder filter in the link").

### D7 — Placement in the form and the filter line

**Chosen:** the select sits after „Bedarfsnachweis" in the DOM, which on `lg` puts it in the empty
first cell of the second row (`Erwachsene` already carries `lg:col-start-2`); the layout without a
reminder is unchanged. The clause follows the form's order, so it comes after „Bedarfsnachweis",
and the archived clause is still appended — it names the toggle's state, not what was found.

### Audit

None. The filter is a read; nothing changes state.

### Architecture record

No ADR — nothing here is hard to reverse. Two lines become incomplete and are updated in the docs
group: chapter 9's log row „Filtering happens in SQL, never in JavaScript" lists what
`listCustomers` narrows in memory (add the campaign reminder, US-49), and chapter 5's domain row
`campaign/` (add who takes part). No other chapter is wrong.

## Risks / Trade-offs

- [A link kept across a new reminder silently means the new one] → the clause names the reminder
  the list was read against, so the line above the table states which one it is.
- [A long name is cut beside other fields] → the `title`, the accessible name and the filter line
  carry it whole; checked with `playwright-cli` at 390, 800 and 1440 px.
- [One more read on every list load] → `findActive` is one row, `receivedCustomerIds` is read only
  when the filter is set and a reminder is on.
