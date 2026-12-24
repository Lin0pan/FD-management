## ADDED Requirements

### Requirement: Filter by the campaign reminder

While a campaign reminder is on, the filters SHALL offer a select labelled with the reminder's
name, offering „Alle" (the default, „not filtered"), „abgehakt" for the households ticked off and
„nicht abgehakt" for those not yet ticked off. It SHALL be named among the filters in force as
„<name>: abgehakt" or „<name>: nicht abgehakt", after „Bedarfsnachweis". While no reminder is on,
the select SHALL NOT be shown.

Source: US-49, US-40

#### Scenario: The households not yet ticked off

- **WHEN** the reminder „Weihnachtstüte" is on, two households are ticked off and three are not,
  and staff choose „nicht abgehakt" under „Weihnachtstüte" and press „Filtern"
- **THEN** only the three households not yet ticked off are listed

#### Scenario: The households ticked off

- **WHEN** staff choose „abgehakt" under „Weihnachtstüte" and press „Filtern"
- **THEN** only the two households ticked off are listed

#### Scenario: Named in the filter line

- **WHEN** staff filter by „Gruppe: Rot" and „Weihnachtstüte: nicht abgehakt"
- **THEN** the line above the table reads „Gefiltert: Gruppe: Rot, Weihnachtstüte: nicht abgehakt,
  ohne archivierte Haushalte"

#### Scenario: The label follows a rename

- **WHEN** DF rename „Weihnachtstüte" to „Ostertüte" while the list is filtered by it
- **THEN** after a reload the select is labelled „Ostertüte", the same households are listed and
  the line names „Ostertüte: nicht abgehakt"

#### Scenario: No reminder, no select

- **WHEN** no reminder is on and staff open „Kunden verwalten"
- **THEN** no select for a reminder is shown among the filters

### Requirement: The reminder filter lists only households taking part

Either state of the reminder filter SHALL list only households taking part in the reminder, active
and blocked ones. An archived household SHALL never be listed by it, even one still carrying a tick
or while „Archivierte Haushalte anzeigen" is ticked. „abgehakt" SHALL therefore list as many
households as the settings' „x von y abgehakt" names x, and „nicht abgehakt" as many as y − x.

Source: US-49, US-40

#### Scenario: The lists add up to the progress

- **WHEN** the settings show „2 von 5 abgehakt"
- **THEN** „abgehakt" lists 2 households and „nicht abgehakt" lists 3

#### Scenario: A blocked household takes part

- **WHEN** a blocked household has not been ticked off and staff filter by „nicht abgehakt"
- **THEN** the blocked household is listed

#### Scenario: An archived household is never listed by it

- **WHEN** a household was ticked off and then archived, and staff tick „Archivierte Haushalte
  anzeigen" and filter by „abgehakt", and then by „nicht abgehakt"
- **THEN** the archived household is listed under neither

#### Scenario: Asking for archived households by status

- **WHEN** staff choose the status „archiviert" and „Weihnachtstüte: nicht abgehakt" and press
  „Filtern"
- **THEN** „Kein Haushalt entspricht den Filtern (Status: archiviert, Weihnachtstüte: nicht
  abgehakt, ohne archivierte Haushalte)." stands in place of the table

### Requirement: The reminder filter in the link

The reminder filter SHALL be carried in the page's address like every other filter, and SHALL name
the reminder on at the time of reading, not the one on when the link was made. While no reminder is
on, an address asking for the filter SHALL list as if it had not been set and SHALL NOT name it
among the filters in force.

Source: US-49

#### Scenario: A reload keeps the view

- **WHEN** staff filter by „Weihnachtstüte: nicht abgehakt" and reload the page
- **THEN** the select still shows „nicht abgehakt" and the same households are listed

#### Scenario: Reset clears it

- **WHEN** staff have filtered by „Weihnachtstüte: abgehakt" and press „Filter zurücksetzen"
- **THEN** the select shows „Alle" and the whole register is listed

#### Scenario: A link kept after the reminder was deleted

- **WHEN** staff open a link filtered by „nicht abgehakt" after the reminder was deleted
- **THEN** the whole register is listed, no select for a reminder is shown, and no „Gefiltert: …"
  line stands above the table

#### Scenario: A link kept across a new reminder

- **WHEN** „Weihnachtstüte" was deleted and „Ostertüte" created, and staff open a link made under
  „Weihnachtstüte" that filters by „nicht abgehakt"
- **THEN** the households not yet ticked off under „Ostertüte" are listed, and the line names
  „Ostertüte: nicht abgehakt"

## MODIFIED Requirements

### Requirement: Filters combine and apply on „Filtern"

Every filter SHALL combine with every other by AND: „Suche", „Status", „Gruppe", „Bedarfsnachweis",
the campaign reminder's filter, „Erwachsene", „Kinder", „Letzte Ausgabe vor", „Nachweis endet vor"
and „Archivierte Haushalte anzeigen". The filters SHALL apply when „Filtern" is pressed, and not
while they are being set.

Source: US-15, US-46, US-49

#### Scenario: Two filters together

- **WHEN** staff choose „Gruppe: Rot" and „Status: gesperrt" and press „Filtern"
- **THEN** only blocked households on odd numbers are listed

#### Scenario: A tick waits for „Filtern"

- **WHEN** staff untick a count box and do not press „Filtern"
- **THEN** the table, the filter line and the dropdown's label are unchanged

#### Scenario: The reminder filter with another

- **WHEN** staff choose „Gruppe: Blau" and „Weihnachtstüte: nicht abgehakt" and press „Filtern"
- **THEN** only households on even numbers that are not yet ticked off are listed
