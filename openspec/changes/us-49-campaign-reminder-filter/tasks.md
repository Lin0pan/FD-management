# Tasks

No infrastructure group: no port, adapter or schema changes (design D5), so no migration either.

## 1. Domain — who takes part, and the filter's predicate

- [x] 1.1 Refactor `campaignProgress` onto a new exported `takesPart(status)` in
      `src/domain/campaign/campaignReminder.ts`, its existing tests untouched and green; committed
      on its own as `refactor(domain): …` (design D4)
- [x] 1.2 Test-first: `matchesCampaignReminderFilter(filter, household, receivedIds)` with one named
      test per rule — a ticked household matches „abgehakt" only, an unticked one „nicht abgehakt"
      only, a blocked household takes part, an archived one matches neither even with a tick — red
      before green, 100 % coverage kept

## 2. Application — `listCustomers` filters by the reminder

- [x] 2.1 Test-first in `list-customers.test.ts` against a hand-written fake
      `CampaignReminderRepository`: the view names the reminder on (`campaignReminder: { name }`) and
      `null` while none is; „abgehakt" / „nicht abgehakt" narrow the rows; their counts equal the
      progress' x and y − x; an archived household with a tick is listed under neither, with
      `includeArchived` and with `status: ["ARCHIVED"]`; the input is ignored while no reminder is
      on; it combines by AND with `group`
- [x] 2.2 Implement: `ListCustomersInput.campaignReminder`, `ListCustomersDeps.campaignReminders`
      (`Pick<…, "findActive" | "receivedCustomerIds">`), `CustomerListView.campaignReminder`;
      `receivedCustomerIds` read only when a reminder is on and the filter set. Gates green:
      `npm run lint && npm run typecheck && npm run test:coverage && npm run build`

## 3. App — the select on `/kunden`

- [x] 3.1 Strings in `src/i18n/de.ts` under `customerList`: the two option labels, the clause
      `campaignReminder(name, state)` used by `filterClauses`; no German literal in `page.tsx`
- [x] 3.2 `src/app/kunden/page.tsx`: `aktion` in `filterParams` (`abgehakt|offen`, `.catch`), the
      select after „Bedarfsnachweis" rendered only when `view.campaignReminder` is not `null`,
      labelled with its name, the clause in `activeFilters` after the certificate's and only while a
      reminder is on (design D1, D2, D3, D7); styling guide §5 (filter controls) and §8 (no hint)
- [x] 3.3 Playwright in `tests/e2e/campaign-reminder.spec.ts` (the isolated register): no select
      before the reminder is on; „nicht abgehakt" and „abgehakt" list the right households and match
      the settings' „x von y abgehakt"; the filter line names „<name>: nicht abgehakt"; an archived
      household with a tick under neither; reload keeps it, „Filter zurücksetzen" clears it; after
      a rename the label follows; after switching off, the old link lists the whole register with no
      select and no filter line. Green on `npm run test:e2e` and `npm run test:e2e:webkit` (dev
      server stopped first)
- [x] 3.4 Look with `playwright-cli` against `npm run start`: the accessibility snapshot names the
      select by the reminder's name; screenshots at 390 px and at the target width with a
      40-character name, the second filter row still aligned; findings fixed before the commit

## 4. Docs

- [x] 4.1 `docs/handout/betriebsanleitung.md`: one paragraph under „Die Kundenliste filtern" and a
      sentence under „Aktionserinnerung" — who is still missing is found in the customer list; an
      archived household never appears in it
- [x] 4.2 arc42 via the `arc42` skill: chapter 9's log row „Filtering happens in SQL…" gains the
      campaign reminder (US-49); chapter 5's domain row `campaign/` gains who takes part;
      `arc42.py check` passes

## Workflow follow-up

- `/two-axis-review` of the branch; fix what the developer agrees with.
- Archive the change as the last commit of the same PR, then `npx openspec validate --all --strict`.
- Open the PR with auto-merge; add a short note to `local_only/openspec-migration/plan.md` on where
  the process rubbed.
