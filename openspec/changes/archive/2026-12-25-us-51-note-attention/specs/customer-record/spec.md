# Spec Delta

## ADDED Requirements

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
