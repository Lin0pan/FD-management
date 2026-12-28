# customer-list Specification

## Purpose

The register as staff read it away from the counter, under „Kunden verwalten" (`/kunden`): one
table of households with a search box and filters, and the group balance above it, and the same list
as an Excel file. It replaces the spreadsheet's autofilter. The two badges in the „Auf einen Blick" card belong to `waiting-list` and
`customer-cards`. How a column's value is worked out belongs to the capability that owns it:
`household-composition` (the counts), `pricing-and-allowances` (the price), `certificates` (the
certificate state) and `customer-numbers-and-groups` (the group).

## Requirements

### Requirement: Rows in customer-number order

The list SHALL show one row per household, in ascending customer-number order, whatever filter is
in force. There SHALL be no other sort order. Every row SHALL link to that household's customer
record. Whenever the list has rows, a count of them („1 Haushalt", „12 Haushalte") SHALL stand
beside the title „Kundenliste".

Source: US-15

#### Scenario: Rows are ordered by customer number

- **WHEN** households hold the numbers 12, 3 and 7
- **THEN** the list shows them in the order 3, 7, 12

#### Scenario: A row opens the record

- **WHEN** staff click a household's name in the list
- **THEN** that household's customer record opens

### Requirement: Archived households are left out unless asked for

The list SHALL leave archived households out by default. They SHALL appear when „Archivierte
Haushalte anzeigen" is ticked, or when the „Status" filter asks for „archiviert". An archived row
SHALL be dimmed and SHALL carry the status word „archiviert", so it is not marked by shading alone.

Source: US-15, US-10, US-11

#### Scenario: Hidden by default

- **WHEN** the register holds an active, a blocked and an archived household and staff open
  „Kunden verwalten" without filtering
- **THEN** the active and the blocked household are listed and the archived one is not

#### Scenario: Shown on request

- **WHEN** staff tick „Archivierte Haushalte anzeigen" and press „Filtern"
- **THEN** the archived household is listed too, dimmed and with the status „archiviert"

#### Scenario: Asking for archived households by status needs no toggle

- **WHEN** staff choose the status „archiviert" and leave „Archivierte Haushalte anzeigen" unticked
- **THEN** the archived households are listed

### Requirement: The columns

Each row SHALL show, in this order:

- „Nr.";
- „Name", as last name, first name;
- „Karte", the card the household holds today, e.g. `50k3`;
- „Gruppe", „Rot" or „Blau";
- „Status", „aktiv", „gesperrt" or „archiviert";
- „Erw. + Kinder";
- „Preis";
- „Nachweis bis", the current certificate's end date followed by „gültig", „läuft bald ab" or
  „abgelaufen";
- „Letzte Ausgabe".

The reminder count SHALL NOT be a column here.

Source: US-15, US-45

#### Scenario: A certificate's state is stated in words

- **WHEN** a household's needs certificate ended yesterday
- **THEN** its „Nachweis bis" cell shows yesterday's date followed by „abgelaufen"

### Requirement: Every value is worked out when the list is read

Every value in a row SHALL be worked out from the records and from today's date at the moment the
list is read, and none SHALL be stored for the list, so a row can change overnight with nothing
written. The price SHALL be the one the settings in force today give for the household's counts.

Source: US-15, US-31, ADR-017

#### Scenario: The day before the 13th birthday

- **WHEN** a household of one grown-up and one child is listed the day before the child's 13th
  birthday
- **THEN** „Erw. + Kinder" reads `1 + 1`

#### Scenario: The 13th birthday

- **WHEN** the same household is listed on the child's 13th birthday
- **THEN** „Erw. + Kinder" reads `2 + 0`, and „Preis" is the price for two grown-ups

### Requirement: The latest hand-out column

„Letzte Ausgabe" SHALL show the day of the household's most recent hand-out in any distribution
session, the running one included. It SHALL show the date only (`TT.MM.JJJJ`), never a time or
„heute", and „–" for a household never served. Only hand-outs SHALL count: not a certificate
reminder, not a campaign-reminder tick. A removed hand-out SHALL stop counting. Archived and
blocked households SHALL follow the same rule. The column SHALL carry no highlighting, however old
the date.

Source: US-45

#### Scenario: A hand-out in the running session counts at once

- **WHEN** a household is served in the distribution session running now
- **THEN** its „Letzte Ausgabe" shows today's date before the session has ended

#### Scenario: A household never served

- **WHEN** a household has no hand-out in any session
- **THEN** its „Letzte Ausgabe" shows „–"

#### Scenario: A removed hand-out stops counting

- **WHEN** a household's latest hand-out is removed and an earlier one remains
- **THEN** „Letzte Ausgabe" shows the day of the earlier hand-out

#### Scenario: A certificate reminder is not a hand-out

- **WHEN** a household was only reminded about its certificate in a session, and not served
- **THEN** „Letzte Ausgabe" does not show that session's day

### Requirement: The mark for a note to heed

While a household's „Bei der Ausgabe beachten" is on (`customer-record`), its row SHALL carry the
counter's glyph beside the name, read out as „Bemerkung beachten", with or without a running
distribution session. An archived household's row SHALL NOT carry it. The glyph SHALL NOT be a
control and SHALL NOT show the note's text. The Excel file SHALL NOT contain the mark.

Source: US-54, US-51

#### Scenario: A marked household with no session running

- **WHEN** a household's „Bei der Ausgabe beachten" is on, no distribution session is running and
  staff open „Kunden verwalten"
- **THEN** its row carries the glyph beside the name, read out as „Bemerkung beachten"

#### Scenario: An unmarked household

- **WHEN** a household has a note but its switch is off
- **THEN** its row carries no glyph

#### Scenario: A blocked household

- **WHEN** a blocked household's switch is on
- **THEN** its row carries the glyph as well as the status „gesperrt"

#### Scenario: An archived household

- **WHEN** a household was archived with its switch on and staff tick „Archivierte Haushalte
  anzeigen" and press „Filtern"
- **THEN** its row is listed without the glyph

#### Scenario: Switched off

- **WHEN** staff switch „Bei der Ausgabe beachten" off in the record and go back to „Kunden
  verwalten"
- **THEN** the household's row no longer carries the glyph

#### Scenario: A long name

- **WHEN** a marked household's name is too long for the column
- **THEN** the name is shortened, the glyph is shown whole, and the table is no wider than without it

### Requirement: The Excel file holds the unfiltered list

The customer list SHALL be available as an Excel file holding one row per active or blocked
household, in ascending customer-number order. Archived households SHALL be left out. Filters set on
„Kunden verwalten" SHALL have no effect on it. Every value SHALL be the one the list shows at the
moment the file is made.

Source: US-52

#### Scenario: Which households are in the file

- **WHEN** the register holds an active household on 12, a blocked one on 3 and an archived one, and
  staff download the file
- **THEN** it holds two rows, 3 before 12, and not the archived household

#### Scenario: A filter does not reach the file

- **WHEN** staff have filtered „Kunden verwalten" to „Gruppe: Blau" and then download the file
- **THEN** the file holds the households of both groups

#### Scenario: A register without households

- **WHEN** no household is registered and staff download the file
- **THEN** it holds the header row and nothing else

### Requirement: The Excel file's columns

The file SHALL hold these columns, in this order: „Nr.", „Nachname", „Vorname", „Karte", „Gruppe",
„Status", „Erwachsene", „Kinder", „Preis", „Nachweis bis", „Nachweisstatus" and „Letzte Ausgabe".
Group, status and certificate state SHALL be written in the words the list uses. It SHALL hold
nothing the list does not show.

Source: US-52, US-15, US-45

#### Scenario: One household

- **WHEN** the household Müller, Anna on number 37 has two grown-ups and three children, holds card
  `37k2`, and its needs certificate ended yesterday
- **THEN** its row reads „37", „Müller", „Anna", „37k2", „Rot", „aktiv", „2", „3", its price,
  yesterday's date, „abgelaufen" and the day of its latest hand-out

#### Scenario: What stays out

- **WHEN** a household has an address, a note and two certificate reminders on record
- **THEN** none of them appears in the file

### Requirement: Values in the Excel file can be calculated with

Customer number and counts SHALL be numbers, „Preis" an amount shown in euros, and „Nachweis bis" and
„Letzte Ausgabe" dates shown as `TT.MM.JJJJ` without a time. Names and card numbers SHALL be text.
A household never served SHALL have an empty „Letzte Ausgabe".

Source: US-52

#### Scenario: A price

- **WHEN** a household pays `3,50 €`
- **THEN** its „Preis" is the number 3.5, shown as `3,50 €`

#### Scenario: The latest hand-out is a day

- **WHEN** a household was last served on 03.12.2026 in the afternoon
- **THEN** „Letzte Ausgabe" is the date 03.12.2026, the day the list shows, with no time of day

#### Scenario: Never served

- **WHEN** a household has no hand-out
- **THEN** its „Letzte Ausgabe" is empty, not „–"

#### Scenario: A name that looks like a formula

- **WHEN** a household's last name begins with `=`
- **THEN** the cell shows the name as it was typed, and nothing is calculated

### Requirement: The Excel file's name and layout

The file SHALL be named `Kundenliste-<JJJJ-MM-TT>.xlsx` and its only sheet `Kundenliste <JJJJ-MM-TT>`,
both after the day in Germany on which it was made. The header row SHALL be bold, stay visible while
scrolling and carry filter buttons. The page SHALL be landscape.

Source: US-52

#### Scenario: Named after the day

- **WHEN** staff download the file on 26 December 2026
- **THEN** it is named `Kundenliste-2026-12-26.xlsx` and its sheet `Kundenliste 2026-12-26`

#### Scenario: Shortly after midnight

- **WHEN** the file is made at 00:30 German time on 27 December 2026
- **THEN** it is named `Kundenliste-2026-12-27.xlsx`

### Requirement: One search box for a number or a name

The box „Suche" SHALL take a customer number, a card number or a name, and SHALL tell which from
what was typed. A customer number SHALL match exactly. A card number SHALL find the household on
that card's customer number, whatever card index was typed. Anything else SHALL be read as a name.
Text that looks like neither, such as `050`, SHALL be read as a name and will match nobody.

Source: US-15, US-04

#### Scenario: A customer number matches exactly

- **WHEN** staff search for `5` and households hold the numbers 5 and 50
- **THEN** only the household on 5 is listed

#### Scenario: A card number finds the household on its slot

- **WHEN** staff search for `50k3` and the household on 50 holds card `50k4`
- **THEN** the household on 50 is listed

### Requirement: A name matches the start of either name, folded

A name SHALL match the beginning of a household's first name or of its last name. The comparison
SHALL ignore case and SHALL spell the German letters out, so that `ä` equals `ae`, `ö` equals `oe`,
`ü` equals `ue` and `ß` equals `ss`; other diacritics SHALL be dropped. The match SHALL NOT be
fuzzy: no sounds-like and no typing-error tolerance.

Source: US-15, US-11

#### Scenario: Typed without umlauts

- **WHEN** staff search for `mueller`
- **THEN** households whose first or last name begins with „Müller" or „Mueller" are listed

#### Scenario: Upper case and ß

- **WHEN** staff search for `WEISS`
- **THEN** a household named „Weiß" is listed

#### Scenario: The start of a name is enough

- **WHEN** staff search for `muellerh`
- **THEN** a household named „Müllerhoff" is listed

### Requirement: Filter by status and by group

The select „Status" SHALL offer „Alle", „aktiv", „gesperrt" and „archiviert", and SHALL list only
households with the status chosen. The select „Gruppe" SHALL offer „Alle", „Rot" and „Blau", and
SHALL list only households in the group chosen. „Alle" SHALL be the default of both and SHALL mean
„not filtered".

Source: US-15, US-31

#### Scenario: Blocked households only

- **WHEN** staff choose the status „gesperrt" and press „Filtern"
- **THEN** only blocked households are listed

#### Scenario: One group only

- **WHEN** staff choose the group „Blau" and press „Filtern"
- **THEN** only households on even customer numbers are listed

### Requirement: Filter by certificate state

The select „Bedarfsnachweis" SHALL offer „Alle" (the default) and three states:

- „gültig (auch bald ablaufende)": a certificate whose end day is today or later;
- „läuft in den nächsten 30 Tagen ab": an end day from today to 30 days ahead;
- „abgelaufen": an end day before today.

A certificate SHALL still be valid on its end day. The 30 days SHALL be fixed, not a setting.

Source: US-15, US-06

#### Scenario: A certificate is valid on its last day

- **WHEN** today is 29.02.2028 and a certificate ends on 29.02.2028
- **THEN** it is listed under „läuft in den nächsten 30 Tagen ab" and under „gültig (auch bald
  ablaufende)", and not under „abgelaufen"

#### Scenario: The day after its last day

- **WHEN** today is 01.03.2028 and a certificate ended on 29.02.2028
- **THEN** it is listed under „abgelaufen" only

#### Scenario: The edge of the 30-day window

- **WHEN** today is 01.03.2027, one certificate ends on 31.03.2027 (30 days ahead) and another on
  01.04.2027 (31 days ahead)
- **THEN** only the first is listed under „läuft in den nächsten 30 Tagen ab", and both are listed
  under „gültig (auch bald ablaufende)"

### Requirement: Filter by the numbers of grown-ups and children

The checkbox dropdowns „Erwachsene" and „Kinder" SHALL list the households whose number of
grown-ups (or children) is one of the boxes ticked. The ticked boxes in one dropdown SHALL be
alternatives. The numbers compared SHALL be the ones „Erw. + Kinder" shows today. Every box ticked
SHALL mean „not filtered", and SHALL be the default. No box ticked SHALL match no household at all.

Source: US-46

#### Scenario: Households with children

- **WHEN** staff untick 0 under „Kinder" and press „Filtern"
- **THEN** only households with at least one child are listed

#### Scenario: Large families

- **WHEN** staff untick 0 to 5 under „Kinder" and press „Filtern"
- **THEN** only households with more than five children are listed

#### Scenario: No box ticked matches nothing

- **WHEN** staff untick every box under „Kinder" and press „Filtern"
- **THEN** no household is listed, and the empty-list message names „Kinder: keine"

### Requirement: Which numbers a count dropdown offers

A count dropdown SHALL offer one box per number that occurs among the households the list can
show: active and blocked households always, archived ones only while „Archivierte Haushalte
anzeigen" is ticked. No other filter SHALL change the boxes offered. A number the filter in force
names SHALL stay offered, ticked, after its last household has gone. A box SHALL be labelled with
the number alone and carry no household count.

Source: US-46

#### Scenario: Only the numbers that occur are offered

- **WHEN** the non-archived households have 0, 1, 2 and 5 children
- **THEN** „Kinder" offers the boxes 0, 1, 2 and 5

#### Scenario: An archived household's number

- **WHEN** only an archived household has 7 children
- **THEN** „Kinder" offers no box 7 until „Archivierte Haushalte anzeigen" is ticked and „Filtern"
  pressed

#### Scenario: The other filters do not narrow the boxes

- **WHEN** staff filter by „Gruppe: Rot", and the only household with 5 children is in Blau
- **THEN** „Kinder" still offers the box 5

#### Scenario: A filtered number stays offered after its last household left

- **WHEN** „Kinder: 1, 7" is in force and the only household with 7 children has been archived
- **THEN** „Kinder" still offers the box 7, ticked

### Requirement: A count dropdown states the filter in force

Collapsed, a count dropdown SHALL state the filter in force, not unsubmitted ticks: „alle" when
not filtered, the ticked numbers when filtered (e.g. „1, 7"), „keine" when no box is ticked. A
filtered dropdown SHALL also wear a coloured border, so text and colour say it together. A link to
the list SHALL carry nothing for a dropdown with every box ticked.

Source: US-46

#### Scenario: Unfiltered

- **WHEN** no count filter is set
- **THEN** both dropdowns read „alle" and carry no coloured border

#### Scenario: Ticking every box again removes the filter

- **WHEN** a „Kinder" filter is in force, and staff tick every box again and press „Filtern"
- **THEN** „Kinder" reads „alle", carries no coloured border, and the link to the list names no
  „Kinder" filter

### Requirement: Filter by the day of the latest hand-out

The day field „Letzte Ausgabe vor" SHALL list the households whose latest hand-out, as „Letzte
Ausgabe" shows it, fell on a day strictly before the day entered. A household never served SHALL
never be listed by it, whatever the day. A day in the future SHALL be accepted.

Source: US-46

#### Scenario: Served the day before

- **WHEN** a household was last served on 30.09.2026 and staff filter by „Letzte Ausgabe vor
  01.10.2026"
- **THEN** the household is listed

#### Scenario: Served on the day itself

- **WHEN** a household was last served on 01.10.2026 and staff filter by „Letzte Ausgabe vor
  01.10.2026"
- **THEN** the household is not listed

#### Scenario: Served the day after

- **WHEN** a household was last served on 02.10.2026 and staff filter by „Letzte Ausgabe vor
  01.10.2026"
- **THEN** the household is not listed

#### Scenario: Served on 29 February

- **WHEN** a household was last served on 29.02.2028 and staff filter by „Letzte Ausgabe vor
  01.03.2028"
- **THEN** the household is listed

#### Scenario: Never served

- **WHEN** a household has no hand-out and staff filter by „Letzte Ausgabe vor" any day
- **THEN** the household is not listed

### Requirement: Filter by the day a certificate ends

The day field „Nachweis endet vor" SHALL list the households whose current needs certificate ends
strictly before the day entered; one ending on that day is still valid on it and SHALL NOT be
listed. Together with „Bedarfsnachweis", a household SHALL meet both. A day in the future SHALL be
accepted.

Source: US-46

#### Scenario: Ending the day before

- **WHEN** a certificate ends on 30.11.2026 and staff filter by „Nachweis endet vor 01.12.2026"
- **THEN** the household is listed

#### Scenario: Ending on the day itself

- **WHEN** a certificate ends on 30.11.2026 and staff filter by „Nachweis endet vor 30.11.2026"
- **THEN** the household is not listed

#### Scenario: Ending the day after

- **WHEN** a certificate ends on 02.12.2026 and staff filter by „Nachweis endet vor 01.12.2026"
- **THEN** the household is not listed

#### Scenario: Ending on 29 February

- **WHEN** a certificate ends on 29.02.2028 and staff filter by „Nachweis endet vor 01.03.2028"
- **THEN** the household is listed

#### Scenario: Combined with the certificate state

- **WHEN** staff choose „läuft in den nächsten 30 Tagen ab" and „Nachweis endet vor" the day ten
  days from today
- **THEN** only households whose certificate ends between today and nine days from today are
  listed

### Requirement: An unreadable day filters nothing and says so

A day field SHALL take a day as `TT.MM.JJJJ`. A day it cannot read (`01.10.`, `31.02.2026`, `abc`)
SHALL filter nothing and SHALL NOT be dropped. The field SHALL keep the text, its label SHALL be
marked as refused, and „Kein gültiges Datum." SHALL stand under it, while the other filters still
apply. Such a day SHALL NOT be named among the filters in force. One typed into the address SHALL
behave the same.

Source: US-46, ADR-013

#### Scenario: An impossible date

- **WHEN** staff enter `31.02.2026` under „Letzte Ausgabe vor" and press „Filtern"
- **THEN** the field still shows `31.02.2026` with „Kein gültiges Datum." under it, the list is not
  narrowed by it, and „Gefiltert: …" does not name it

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

### Requirement: The view lives in its link

The filters SHALL be carried in the page's address, so a reload shows the same view and a link
passed to a colleague shows the same table. A value in the address that cannot be read SHALL count
as not set, never as an error page. „Filter zurücksetzen" SHALL clear every filter and field,
back to the plain register.

Source: US-15, US-46

#### Scenario: A reload keeps the view

- **WHEN** staff have filtered the list and reload the page
- **THEN** the same filters are in force and shown in their controls, and the same rows are listed

#### Scenario: An unreadable status in the address

- **WHEN** the address names a status that does not exist
- **THEN** the list is shown as if no status had been chosen

#### Scenario: Reset clears everything

- **WHEN** staff have set a search, a status, both day fields and a count filter, and press „Filter
  zurücksetzen"
- **THEN** every control shows its default, every count box is ticked, and the whole register is
  listed

### Requirement: The filters in force are named above the table

Whenever anything is filtered and rows remain, „Gefiltert: …" SHALL stand above the table, naming
the filters in force in the order of the form, then „einschließlich archivierter Haushalte" or
„ohne archivierte Haushalte". The archived clause SHALL be named even at its default, so that an
empty result is not taken for a deleted household. The plain register SHALL carry no such line.

Source: US-15, US-46

#### Scenario: A filtered list says so

- **WHEN** staff filter by „Gruppe: Blau"
- **THEN** the line above the table reads „Gefiltert: Gruppe: Blau, ohne archivierte Haushalte"

#### Scenario: The day filters are named with their day

- **WHEN** staff filter by „Kinder" 1 and 7 and by „Letzte Ausgabe vor 01.10.2026"
- **THEN** the line reads „Gefiltert: Kinder: 1, 7, Letzte Ausgabe vor 01.10.2026, ohne
  archivierte Haushalte"

#### Scenario: The unfiltered register has no filter line

- **WHEN** staff open „Kunden verwalten" without filtering and households are registered
- **THEN** no „Gefiltert: …" line is shown

### Requirement: An empty result is stated, never blank

Where no household matches, a message SHALL stand in place of the table. When anything is
filtered, it SHALL be „Kein Haushalt entspricht den Filtern (…).", naming the same clauses as
„Gefiltert: …". On the unfiltered register it SHALL be „Es ist noch niemand aufgenommen.".

Source: US-15

#### Scenario: No match names the filters

- **WHEN** staff search for `Zzzz` and nobody's name begins with it
- **THEN** „Kein Haushalt entspricht den Filtern (Suche „Zzzz“, ohne archivierte Haushalte)."
  stands in place of the table

#### Scenario: Nobody registered yet

- **WHEN** the register is empty and staff open „Kunden verwalten"
- **THEN** „Es ist noch niemand aufgenommen." stands in place of the table

### Requirement: The group balance counts the whole register

The card „Auf einen Blick" SHALL show „Rot: n · Blau: m", counting every household that holds a
customer number, active and blocked alike, and no archived one. No filter SHALL change it. Its
hint SHALL read „Alle Haushalte mit Kundennummer je Gruppe.": a blocked household keeps its slot.

Source: US-15, US-31, ADR-017

#### Scenario: A blocked household counts, an archived one does not

- **WHEN** the register holds an active household on 7, a blocked one on 9 and an archived one on 8
- **THEN** the balance reads „Rot: 2 · Blau: 0"

#### Scenario: Filters do not move the balance

- **WHEN** staff filter the list to „Gruppe: Blau"
- **THEN** the balance still shows both groups' full counts

### Requirement: The list before any settings exist

While no settings version is in force, „Kunden verwalten" SHALL show „Es sind noch keine
Einstellungen hinterlegt. Bitte die Grundeinstellungen einspielen." and a link „Einstellungen" in
place of the list, since no household can be priced yet.

Source: US-14, US-15

#### Scenario: A fresh installation

- **WHEN** no settings have taken effect and staff open „Kunden verwalten"
- **THEN** the message and the link „Einstellungen" are shown, and no table
