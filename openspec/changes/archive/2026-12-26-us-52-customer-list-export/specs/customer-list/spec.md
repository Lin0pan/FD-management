# Spec Delta

## ADDED Requirements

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
