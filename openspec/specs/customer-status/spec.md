# customer-status Specification

## Purpose

Where a household stands on the register: active, blocked or archived, the moves between them and
what each move records. It also owns the no-show count, the figure that suggests archiving and never
does it. How the counter treats a blocked or archived household is `counter-handout`; what an
archived number frees is `customer-numbers-and-groups`.

## Requirements

### Requirement: Three statuses and four moves

A household SHALL be „aktiv", „gesperrt" or „archiviert". The only moves SHALL be aktiv to gesperrt,
gesperrt to aktiv, aktiv to archiviert and gesperrt to archiviert. Every other move SHALL be
refused, including every move out of „archiviert" and a move to the status already held. No move
SHALL ever be made automatically.

Source: US-08, US-10

#### Scenario: A blocked household can be archived

- **WHEN** staff archive a blocked household with a reason
- **THEN** it is archived

#### Scenario: No way back out of the archive

- **WHEN** a household is archived
- **THEN** neither the record nor the counter offers to block, unblock or reactivate it

### Requirement: Blocking needs a reason

„Sperren" SHALL ask for „Grund der Sperre" and SHALL refuse an empty or blank reason with „Bitte einen
Grund angeben.". A blocked household SHALL keep its number, card and record, and SHALL free no slot.
The reason SHALL be shown as „Sperrgrund" in the record and at the counter. Blocking SHALL write an
audit entry carrying the reason, then show „Kunde gesperrt.".

Source: US-08, ADR-006

#### Scenario: Blocking

- **WHEN** staff block a household with the reason „Hausverbot nach Vorfall am Ausgabetag."
- **THEN** its status is „gesperrt", and the record shows that reason as „Sperrgrund"

#### Scenario: No reason

- **WHEN** staff press „Sperren" with „Grund der Sperre" empty
- **THEN** nothing changes and „Bitte einen Grund angeben." is shown

#### Scenario: Already blocked elsewhere

- **WHEN** a screen opened before the household was blocked elsewhere tries to block it
- **THEN** it is refused with „Dieser Kunde kann nicht gesperrt werden. Bitte die Seite neu laden."

### Requirement: Lifting a block needs no reason

Any staff member SHALL be able to lift a block, at any time, with no reason asked. There SHALL be no
expiry. „Sperre aufheben" SHALL first show „Sperre wird aufgehoben: „<Grund>“.", and only „Sperre
jetzt aufheben" SHALL carry it out. The household SHALL be „aktiv" again and its reason cleared.
The audit entry SHALL carry the reason lifted, and „Sperre aufgehoben." SHALL be shown.

Source: US-08, ADR-006

#### Scenario: Lifting

- **WHEN** staff lift the block of a household blocked for „Hausverbot"
- **THEN** its status is „aktiv", no „Sperrgrund" is shown, and the audit entry names „Hausverbot"

#### Scenario: Not blocked any more

- **WHEN** a screen opened earlier tries to lift a block that was already lifted
- **THEN** it is refused with „Dieser Kunde ist nicht gesperrt. Bitte die Seite neu laden."

### Requirement: Archiving needs a reason and cannot be undone

„Diesen Haushalt archivieren" in the record, or „Archivieren" at the counter, SHALL ask for „Grund
der Archivierung". It SHALL refuse a blank reason with „Bitte einen Grund angeben." and SHALL warn
„Kundennummer <n> wird frei. Rückgängig machen nicht möglich.". Only „Jetzt archivieren" SHALL carry
it out. The audit entry SHALL carry the reason, and „Haushalt archiviert." SHALL be shown.

Source: US-10, ADR-006

#### Scenario: Archiving

- **WHEN** staff archive the household on 37 with the reason „Weggezogen"
- **THEN** it is „archiviert", 37 is free, and the record shows the day and „Weggezogen"

#### Scenario: Already archived

- **WHEN** a screen opened earlier tries to archive a household archived meanwhile
- **THEN** it is refused with „Dieser Haushalt ist bereits archiviert. Bitte die Seite neu laden."

### Requirement: An archived household is kept for good

Archiving SHALL keep the whole record indefinitely: its members, certificate, cards, hand-outs, its
former number, the day and the reason. Nothing about a household SHALL ever be deleted. An archived
household SHALL stay findable in the customer list and in the archive search at registration.

Source: US-10, ADR-010

#### Scenario: Found years later

- **WHEN** a household archived two years ago is searched for by name in the archive search
- **THEN** it is found, with its former number, the day it was archived and the reason

### Requirement: The no-show count

The no-show count SHALL be how many of the household's own distribution sessions it has missed in an
unbroken run up to the latest one. A session SHALL count when it has ended, served the household's
current group, began after the household joined, and holds no hand-out for it, whether or not the
household was blocked at the time. A discarded session SHALL never count.

Source: US-10, US-36

#### Scenario: Missed twice since the last visit

- **WHEN** a „Rot" household collected at one session and missed the two „Rot" sessions after it
- **THEN** its no-show count is 2

#### Scenario: Another group's sessions do not count

- **WHEN** only „Blau" sessions were held since a „Rot" household last collected
- **THEN** its no-show count is 0

#### Scenario: Sessions before joining do not count

- **WHEN** a household registered after the latest ended session
- **THEN** its no-show count is 0

#### Scenario: Sessions during a block count

- **WHEN** a „Rot" household was blocked across the last two „Rot" sessions and collected at neither
- **THEN** its no-show count is 2

### Requirement: The no-show count is shown, never acted on

A no-show count above zero SHALL be shown in the record under „Ausgaben in Folge verpasst" as
„<n> Ausgaben", and at the counter as „<n> Ausgaben in Folge verpasst". A count of zero SHALL show
nothing, and no count SHALL be highlighted, however high. No count and no expired certificate SHALL
ever archive or block a household. Archiving and blocking SHALL stay offered at the counter and in
the record, always as a staff decision.

Source: US-10

#### Scenario: Three missed in a row

- **WHEN** a household has missed three of its sessions in a row
- **THEN** the counter shows „3 Ausgaben in Folge verpasst" and the household stays „aktiv"
