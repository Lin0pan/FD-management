# customer-record Specification

## Purpose

A household's record, the „Kundenübersicht" at `/kunden/[id]`: where everything known about the
household is read, and where its personal data, its members and its note are corrected. The other
parts the record shows are specified where they belong: status, block and archive in
`customer-status`, the number in `customer-numbers-and-groups`, the card in `customer-cards`, the
certificate in `certificates`, the hand-out history and balance in `counter-handout` and
`pricing-and-allowances`, and the campaign checkbox in `campaign-reminders`.

## Requirements

### Requirement: The record states who the household is

The record SHALL show at its top the household's number and group („Nr. <n> · <Gruppe>"), its
status, its card number and „Aufgenommen". „Aufgenommen" SHALL be the day its first card was issued,
which no later card moves. The record SHALL be reached from the customer list and from the counter.

Source: US-16, US-01, US-30

#### Scenario: A reissued card does not move the registration day

- **WHEN** a household registered on 01.03.2026 has its card reissued on 01.06.2026
- **THEN** „Aufgenommen" still shows 01.03.2026

### Requirement: Correcting personal data

„Person und Anschrift speichern" SHALL save the customer's names, birthdate and address under the
same rules registration applies. A corrected name or birthdate SHALL also be carried into the
customer's own household row, in the same save. The customer number SHALL NOT be editable here.
Saving SHALL write an audit entry naming the personal data as changed, with no reason asked.

Source: US-16, ADR-006

#### Scenario: A misspelt last name

- **WHEN** staff correct „Mustre" to „Muster" and save
- **THEN** the record and the customer's own household row both read „Muster"

#### Scenario: A required field emptied

- **WHEN** staff clear „Straße" and save
- **THEN** nothing is saved and the field is marked as required

### Requirement: Editing the household

„Haushalt speichern" SHALL replace the household's members with the rows as they stand, under the
same rules registration applies. The customer's own row SHALL be locked: its fields read-only and
its remove control greyed, since a household without the customer is refused. The counts, the egg
allowance and the price SHALL follow the rows as staff type. Saving SHALL write an audit entry.

Source: US-16, US-13

#### Scenario: A baby is added

- **WHEN** staff add a member born last month and press „Haushalt speichern"
- **THEN** the household counts one more child, and the price shown follows

#### Scenario: The customer's own row

- **WHEN** staff open the household editor
- **THEN** the customer's own row cannot be edited or removed there

### Requirement: The note

„Bemerkung" SHALL hold one free-text note per household, optional, of at most 4000 characters after
trimming. It SHALL be shown at the counter. An empty note SHALL read „Keine Bemerkung hinterlegt.".
Saving SHALL write an audit entry that does not contain the note's text.

Source: US-16, ADR-006

#### Scenario: A note too long

- **WHEN** staff save a note of 4001 characters
- **THEN** nothing is saved and „Die Notiz ist zu lang (4001 Zeichen, höchstens 4000)." is shown

#### Scenario: Clearing the note

- **WHEN** staff empty the note and save
- **THEN** the record shows „Keine Bemerkung hinterlegt."

### Requirement: Marking the note for the hand-out

Beside „Bemerkung", the record SHALL offer a switch „Bei der Ausgabe beachten", off for every
household until someone switches it on. Changing it SHALL save at once, without a button, a reason
or a confirmation, with or without a running session. It SHALL be switchable on with an empty note.
Saving or clearing the note SHALL leave it as it is, and it SHALL stay on until a person switches it
off.

Source: US-51

#### Scenario: A newly registered household

- **WHEN** staff open the record of a household registered a moment ago
- **THEN** „Bei der Ausgabe beachten" is off

#### Scenario: Switched on after printing a card

- **WHEN** staff write „neue Karte aushändigen" into the note and switch „Bei der Ausgabe beachten" on
- **THEN** the record shows the switch on after a reload, and the counter shows the note at the next
  lookup (`counter-handout`)

#### Scenario: Without a note

- **WHEN** staff switch „Bei der Ausgabe beachten" on for a household whose note is empty
- **THEN** the switch is on and the record still reads „Keine Bemerkung hinterlegt."

#### Scenario: Clearing the note

- **WHEN** the switch is on and staff empty the note and save
- **THEN** the switch stays on

#### Scenario: Switched off in the record

- **WHEN** staff switch „Bei der Ausgabe beachten" off in the record
- **THEN** the counter shows no banner for that household at the next lookup

#### Scenario: A blocked household

- **WHEN** a household is blocked
- **THEN** its switch can still be changed, like the note itself

#### Scenario: An archived household

- **WHEN** staff open the record of an archived household whose switch was on when it was archived
- **THEN** no switch is shown, and a change sent from a screen opened before the archiving is
  refused with „Dieser Haushalt ist archiviert. Bitte die Seite neu laden."

### Requirement: A marked note stands out in the record

While „Bei der Ausgabe beachten" is on, the record's „Bemerkung" section SHALL carry the counter's
glyph beside its heading, read out as „Bemerkung beachten", and an edge in the glyph's colour. Both
SHALL follow the switch as soon as it is saved, without a reload. An archived household's record
SHALL show neither.

Source: US-54, US-51

#### Scenario: Opening a marked household

- **WHEN** staff open the record of a household whose switch is on
- **THEN** the „Bemerkung" section carries the glyph and the coloured edge, and no other section does

#### Scenario: Switched on

- **WHEN** staff switch „Bei der Ausgabe beachten" on in the record
- **THEN** the glyph and the edge appear without the page being reloaded

#### Scenario: Switched off

- **WHEN** staff switch it off again
- **THEN** the glyph and the edge are gone without the page being reloaded

#### Scenario: A blocked household

- **WHEN** staff open the record of a blocked household whose switch is on
- **THEN** the „Bemerkung" section carries the glyph and the edge

#### Scenario: An archived household

- **WHEN** staff open the record of a household archived with its switch on
- **THEN** the „Bemerkung" section carries neither

### Requirement: Switching the mark is audited

Switching „Bei der Ausgabe beachten" on SHALL write an audit entry, and switching it off SHALL write
another, wherever it was switched. Neither SHALL contain the note's text. Submitting the state it
already has SHALL change nothing and write no entry.

Source: US-51, ADR-006

#### Scenario: Handed over at the counter

- **WHEN** staff switch the mark on in the record and a colleague presses „Gesehen" at the counter
- **THEN** the audit log holds one entry for switching it on and one for switching it off, with the
  times they happened and no note text

#### Scenario: Two screens switch it off

- **WHEN** the mark is switched off on one screen and then again on a screen opened before
- **THEN** only the first writes an audit entry

### Requirement: A blocked household's record stays editable

A block SHALL turn a household away at the counter but SHALL NOT freeze its record: personal data,
household and note SHALL stay editable while it is blocked.

Source: US-08, US-16

#### Scenario: A birth during a block

- **WHEN** staff add a member to a blocked household's household and save
- **THEN** the household is saved

### Requirement: An archived record is read-only

An archived household's record SHALL show a banner „Archiviert" with „Am <Datum>. Grund: „<Grund>“"
and „Nicht mehr änderbar. Die Kundennummer kann inzwischen einem anderen Haushalt gehören.". It SHALL
offer no control that changes the record. A change sent from a screen opened before the archiving
SHALL be refused with „Dieser Haushalt ist archiviert. Bitte die Seite neu laden.".

Source: US-16, US-10

#### Scenario: Opening an archived record

- **WHEN** staff open the record of a household archived on 01.10.2026 because it moved away
- **THEN** the banner names that day and reason, and the household cannot be edited

#### Scenario: A stale screen

- **WHEN** a record left open is saved after the household was archived elsewhere
- **THEN** nothing is saved and „Dieser Haushalt ist archiviert. Bitte die Seite neu laden." is shown
