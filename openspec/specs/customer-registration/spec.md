# customer-registration Specification

## Purpose

Taking a household onto the register at „Neuen Kunden aufnehmen" (`/kunden/neu`): the form, its
defaults, the search for a household archived before and the pre-fill from it. The group and number
it assigns are `customer-numbers-and-groups`, the household rows `household-composition`, the
certificate fields `certificates` and the first card `customer-cards`. Registering someone off the
waiting list is `waiting-list`.

## Requirements

### Requirement: What the registration form asks for

The form SHALL ask for:

- „Person und Anschrift": „Vorname", „Nachname", „Geburtsdatum", „Straße", „Hausnummer", „PLZ" and
  „Ort", together with the needs certificate;
- „Haushalt";
- „Zuordnung";
- „Bemerkung (optional)".

Every field but the note SHALL be required. A blank required field SHALL be marked „Pflichtfeld."
and nothing SHALL be saved.

Source: US-01, US-16

#### Scenario: A required field left blank

- **WHEN** staff press „Aufnehmen" with „Straße" empty
- **THEN** nothing is saved and „Straße" is marked „Pflichtfeld."

#### Scenario: The note may stay empty

- **WHEN** staff register a household with „Bemerkung (optional)" empty
- **THEN** the household is registered

### Requirement: A blank form starts in Delbrück

A registration form that starts blank SHALL hold „PLZ" 33129 and „Ort" Delbrück, both editable and
still required. A form filled in from an archived record or a waiting-list entry SHALL hold that
record's address instead.

Source: US-44

#### Scenario: A walk-in

- **WHEN** staff open „Neuen Kunden aufnehmen"
- **THEN** „PLZ" holds 33129 and „Ort" holds Delbrück

#### Scenario: Filled in from the archive

- **WHEN** staff take over an archived household that lived in 33142 Büren
- **THEN** „PLZ" holds 33142 and „Ort" holds Büren

### Requirement: The applicant's own household row

The household table SHALL open with the applicant's own row, which mirrors „Vorname", „Nachname"
and „Geburtsdatum" from „Person und Anschrift" and cannot be edited or removed in the table. Further
members SHALL be added with „Weiteres Haushaltsmitglied" and removed with „Zeile entfernen".

Source: US-01, US-43

#### Scenario: Typing the applicant's name

- **WHEN** staff type the applicant's first name under „Person und Anschrift"
- **THEN** the first row of the household table shows the same name

### Requirement: Registering a household

„Aufnehmen" SHALL register the household as active, with no certificate reminders yet, on the
number chosen, and with its first card issued in the same act. It SHALL then open the new record
with „Kunde aufgenommen.". Registering SHALL write an audit entry naming what was decided: the
number, the group, the status and the card. Where staff chose another card number than suggested, the
entry SHALL state it.

Source: US-01, US-24, US-25, US-55, ADR-006

#### Scenario: A walk-in registered

- **WHEN** staff fill in the form for a household of two and press „Aufnehmen"
- **THEN** the household's record opens with „Kunde aufgenommen.", showing status „aktiv", the
  number chosen and the household's card

#### Scenario: A card number chosen by staff

- **WHEN** staff register a household on 33 with `33k4` where `33k1` was suggested
- **THEN** the registration's audit entry states `33k4`

#### Scenario: The suggested card number kept

- **WHEN** staff register a household with the suggested card number
- **THEN** the audit entry names the card as decided and states no card number

### Requirement: A full register offers the waiting list

When every number up to the quota is held, the form SHALL show „Alle <N> Kundennummern sind
vergeben." at its top, with a link „Stattdessen auf die Warteliste setzen". The form SHALL stay on
screen with saving disabled and no number offered.

Source: US-01, US-12, US-24

#### Scenario: No number free

- **WHEN** all 240 numbers are held and staff open „Neuen Kunden aufnehmen"
- **THEN** „Alle 240 Kundennummern sind vergeben." and „Stattdessen auf die Warteliste setzen" are
  shown and „Aufnehmen" cannot be pressed

### Requirement: The archive search is folded away

The search „Im Archiv suchen" SHALL be a closed fold whose summary asks „War dieser Haushalt schon
einmal aufgenommen?". It SHALL open closed on every page load and SHALL NOT remember having been
opened.

Source: US-19, US-11

#### Scenario: Closed on arrival

- **WHEN** staff open „Neuen Kunden aufnehmen", even after opening the search on an earlier visit
- **THEN** the archive search is closed and only its question shows

### Requirement: Searching the archive

The search SHALL take „Nachname", „Vorname" and „Geburtsdatum", at least one of them. A name SHALL
match the start of the stored name, folded as the customer list folds it, and a birthdate SHALL match
exactly. Every criterion given SHALL hold. Only archived households SHALL be found, most recently
archived first. Searching SHALL write nothing.

Source: US-11, US-15

#### Scenario: No criterion

- **WHEN** staff press „Suchen" with all three fields empty
- **THEN** „Bitte Nachname, Vorname oder Geburtsdatum eingeben." is shown

#### Scenario: An active household is not found

- **WHEN** staff search for the name of a household that is still active
- **THEN** it is not among the results

#### Scenario: Nothing found

- **WHEN** no archived household matches
- **THEN** „Kein archivierter Haushalt gefunden." is shown

### Requirement: What a search result shows

The results SHALL be headed „1 archivierter Haushalt gefunden" or „<n> archivierte Haushalte
gefunden". Each SHALL show the name, birthdate, address, „<n> Personen im Haushalt", „Archiviert
am", „Grund der Archivierung" verbatim and „Frühere Kundennummer". The former number SHALL be marked
as for recognition only, since it may belong to another household by now. At most 20 SHALL be shown.

Source: US-11

#### Scenario: Too many matches

- **WHEN** more than 20 archived households match
- **THEN** 20 are shown with „Mehr als 20 Treffer. Bitte mit Vorname oder Geburtsdatum eingrenzen."

### Requirement: Taking over an archived household's data

„Daten übernehmen" SHALL fill the form with the archived household's personal data, address and
members, all editable. It SHALL NOT carry over the number, the card, the certificate, the reminder
count or the note. The form SHALL then show „Daten aus dem Archiv übernommen", naming the record, and
offer „Übernahme verwerfen und leer beginnen".

Source: US-11

#### Scenario: Taking over

- **WHEN** staff press „Daten übernehmen" on an archived household
- **THEN** the form holds that household's names, address and members, the certificate fields are
  empty, and the notice says the household gets a new number and a new card

#### Scenario: Starting blank again

- **WHEN** staff press „Übernahme verwerfen und leer beginnen"
- **THEN** the form is blank again, with „PLZ" 33129 and „Ort" Delbrück

### Requirement: A returning household is registered anew

Registering from archived data SHALL create a new household. Its number SHALL follow the usual rules
and is never guaranteed to be the old one, and its reminder count SHALL start at zero. The archived
record SHALL stay as it was, never merged, overwritten or reopened. The new record SHALL only note
that the household is known from that one, and the audit entry SHALL name the link.

Source: US-11, US-10, ADR-010

#### Scenario: The archived record is untouched

- **WHEN** a household is registered from the data of an archived one
- **THEN** the archived record is still archived with its reason and former number, and the new
  household is a separate record
