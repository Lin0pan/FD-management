# Spec Delta

## ADDED Requirements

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
