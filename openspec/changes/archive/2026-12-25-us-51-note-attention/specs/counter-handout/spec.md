# Spec Delta

## ADDED Requirements

### Requirement: A note to heed is announced at the top

While a household's „Bei der Ausgabe beachten" is on (`customer-record`), a lookup SHALL show a
banner „Bemerkung beachten" at the top of the mask, above the verdict, in an accent colour and with
a glyph of its own, and a button „Gesehen" that switches the mark off. It SHALL NOT repeat the
note's text, which stays where it stands. It SHALL block nothing, and serving SHALL NOT switch it off.

Source: US-51

#### Scenario: The new card is ready

- **WHEN** a household whose note reads „neue Karte aushändigen" and whose mark is on is looked up
- **THEN** the banner „Bemerkung beachten" stands above the verdict without the note's text, and
  „neue Karte aushändigen" stands in the note at the foot of the mask

#### Scenario: Seen

- **WHEN** staff press „Gesehen"
- **THEN** the banner is gone, the note itself stays as it was, and the next lookup of that
  household shows no banner

#### Scenario: Served without pressing „Gesehen"

- **WHEN** staff record the hand-out while the banner stands
- **THEN** the hand-out is recorded as ever, and the banner stands again when the household is
  looked up once more

#### Scenario: The mark without a note

- **WHEN** a household whose note is empty and whose mark is on is looked up
- **THEN** the banner reads „Bemerkung beachten" as ever, and the note reads „Keine Bemerkung
  hinterlegt."

#### Scenario: A blocked household

- **WHEN** a blocked household whose mark is on is looked up
- **THEN** the verdict is „Gesperrt" and the banner stands as well

#### Scenario: An archived household

- **WHEN** an archived household whose mark was on when it was archived is looked up
- **THEN** the verdict is „Archiviert" and no banner is shown

#### Scenario: Not marked

- **WHEN** a household whose mark is off is looked up
- **THEN** no banner is shown, and its note stands at the foot of the mask as ever

#### Scenario: Pressed on a stale screen

- **WHEN** „Gesehen" is pressed after a colleague already switched the mark off
- **THEN** the banner is gone and no second audit entry is written

## MODIFIED Requirements

### Requirement: The session's household list

Below the counter SHALL stand every non-archived household of the session's groups, in number order.
The columns are those of the customer list with „Erinnerungen" in place of „Letzte Ausgabe", plus
„Heute", which reads „abgeholt" for a household served in this session. A marked household SHALL
carry the banner's glyph by its name. A name SHALL look that household up. The list SHALL write
nothing.

Source: US-23, US-41, US-45, US-51

#### Scenario: Looking up from the list

- **WHEN** staff click a household's name in the list
- **THEN** that household is looked up, as if its number had been typed

#### Scenario: A marked household in the list

- **WHEN** a household of the session's group has its mark on
- **THEN** its row carries the glyph beside the name, read out as „Bemerkung beachten", and loses it
  once „Gesehen" is pressed and the list is shown again

### Requirement: The household can be managed at the counter

While a session runs, the counter SHALL let staff add or edit the household's note in place, switch
„Bei der Ausgabe beachten" on or off beside it (`customer-record`), log a certificate reminder and
record a renewal (`certificates`), tick the campaign box (`campaign-reminders`), and block or
archive the household (`customer-status`). „Zur Kundenübersicht" SHALL open the record. None of
these SHALL be locked by a session ending.

Source: US-34, US-41, US-16, US-51

#### Scenario: A note written at the counter

- **WHEN** staff add a note at the counter and save it
- **THEN** the household's record shows the same note

#### Scenario: Marked at the counter

- **WHEN** staff switch „Bei der Ausgabe beachten" on at the counter
- **THEN** the banner stands at once, and the household's record shows the switch on
