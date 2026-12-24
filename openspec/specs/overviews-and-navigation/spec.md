# overviews-and-navigation Specification

## Purpose

How DF find their way: the navigation bar, the Start screen with what is pushed at them („Zu
erledigen", a running session, a backup that is due), and „Übersichten", where lists are looked up.
Every list named here is owned by its own capability; this spec owns where it appears and when.

## Requirements

### Requirement: The navigation bar

Every screen SHALL carry a navigation bar „Hauptnavigation" with, in this order: „Start", „Ausgabe",
„Kunden verwalten", „Übersichten" and „Einstellungen". Each label SHALL be its page's heading. The
bar SHALL mark the section the current page belongs to by more than colour.

Source: US-17, US-38

#### Scenario: On a customer record

- **WHEN** staff open a household's record
- **THEN** „Kunden verwalten" is marked as the current section

### Requirement: Which pages belong to which section

„Kunden verwalten" SHALL own the customer list, registration, every record and „Warteliste".
„Übersichten" SHALL own „Ausgabetermine", each session's detail, „Karten neu ausstellen" and
„Karten drucken". „Ausgabe", „Start" and „Einstellungen" SHALL each own their own page. No URL SHALL
move when a page changes section.

Source: US-17, US-38, US-39

#### Scenario: Opening a past session

- **WHEN** staff open „Ausgabe vom 01.10.2026"
- **THEN** „Übersichten" is marked as the current section

### Requirement: The Start screen

„Start" SHALL greet with „Willkommen im Delbrücker Füllhorn" and „Heute ist <Datum>.", with no clock
time. Below that SHALL stand, when there is one, the running session („Ausgabe läuft", „Begonnen:"
and „Zur Ausgabe"), then the backup reminder (`backup-restore`), then „Zu erledigen". The Start screen
SHALL NOT name a week's colour or the next distribution.

Source: US-17, US-34, US-36, US-48

#### Scenario: During an afternoon

- **WHEN** a session is running and staff open „Start"
- **THEN** „Ausgabe läuft" with its start and a link „Zur Ausgabe" is shown

#### Scenario: Before any settings

- **WHEN** no settings version is in force
- **THEN** „Start" still renders, stating „Die Einstellungen sind noch nicht hinterlegt." with a
  link „Einstellungen"

### Requirement: „Zu erledigen" lists only what is waiting

„Zu erledigen" SHALL list a to-do only while its count is above 0, and SHALL NOT be shown at all when
none is. The to-dos SHALL be „Karten neu ausstellen", then „Karten drucken", each with its count and
linking to its list. A list that cannot be brought back to 0, such as „Ausgabetermine", SHALL never
be a to-do.

Source: US-38, US-39

#### Scenario: Nothing to do

- **WHEN** no card is due for reissue and none waits to be printed
- **THEN** „Start" shows no „Zu erledigen"

#### Scenario: Cards waiting to be printed

- **WHEN** two cards wait to be printed and none is due for reissue
- **THEN** „Zu erledigen" lists „Karten drucken" with 2, and nothing else

### Requirement: „Übersichten" always shows every list

„Übersichten" SHALL show one tile per list, grouped under „Kunden" („Karten neu ausstellen", „Karten
drucken") and „Ausgaben" („Ausgabetermine"). Each tile SHALL show its count, 0 included, and link to
its list. A tile and its to-do SHALL show the same count, counted the same way as the list itself.

Source: US-38, US-39

#### Scenario: A count of zero

- **WHEN** no card waits to be printed
- **THEN** the „Karten drucken" tile is shown with 0

#### Scenario: One count everywhere

- **WHEN** three households are due a new card
- **THEN** the tile, the to-do, the list and the hub's badge all say 3

### Requirement: Shortcuts stay where they were

„Kunden verwalten" SHALL keep, beside its list, the links „Neuen Kunden aufnehmen", „Warteliste" (with
its badge, `waiting-list`) and „Karten neu ausstellen" with a count shown at 0 too („1 Karte",
„<n> Karten"). „Ausgabe" SHALL keep its link „Alle Ausgabetermine".

Source: US-17, US-38, US-13

#### Scenario: The hub's card count

- **WHEN** no card is due for reissue
- **THEN** the hub's „Karten neu ausstellen" link carries „0 Karten"
