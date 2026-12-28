# Spec Delta

## ADDED Requirements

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
