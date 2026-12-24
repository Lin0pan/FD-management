# certificates Specification

## Purpose

The needs certificate („Bedarfsnachweis") that entitles a household to shop: its type and end date,
whether it is still valid, the reminders logged while it has lapsed, its renewal, and the list of
certificate types („Arten des Nachweises") DF maintain. An expired certificate starts a
conversation at the counter and never turns anyone away; the counter's verdict is `counter-handout`.

## Requirements

### Requirement: A certificate is valid through its end day

Every household SHALL have one current certificate, with a type („Art des Nachweises") and an end
date („Nachweis gültig bis"). It SHALL be valid up to and including its end date, and expired from
the day after. It SHALL count as „läuft bald ab" while valid and ending within the next 30 days.
These 30 days SHALL be fixed, not a setting.

Source: US-06, US-15, US-46

#### Scenario: The day before the end date

- **WHEN** a certificate ends on 31.03.2027 and today is 30.03.2027
- **THEN** it is valid and „läuft bald ab"

#### Scenario: The end date itself

- **WHEN** today is 31.03.2027
- **THEN** it is still valid

#### Scenario: The day after the end date

- **WHEN** today is 01.04.2027
- **THEN** it is „abgelaufen"

#### Scenario: Ending on 29 February

- **WHEN** a certificate ends on 29.02.2028
- **THEN** it is valid on 29.02.2028 and „abgelaufen" on 01.03.2028

### Requirement: An expired certificate never blocks a hand-out

An expired certificate SHALL never stop a household from being served, never block it and never
archive it. Wherever the end date is shown, the number of reminders logged SHALL be shown beside it
as „Erinnerungen an den Nachweis". What that number means SHALL be left to staff: no threshold SHALL
exist, configured or fixed, and nothing SHALL prompt or advise.

Source: US-06, US-10

#### Scenario: Served with an expired certificate

- **WHEN** a household whose certificate expired last week is looked up at the counter
- **THEN** it can be served, and the counter shows the end date and the reminder count

### Requirement: Logging a reminder

While a distribution session is running, the counter SHALL offer „Erinnerung erfassen" for a
household whose certificate has expired. It SHALL raise the reminder count by one and show
„Erinnerung erfasst.". At most one reminder SHALL be logged per household per session. A reminder
SHALL write an audit entry naming the resulting count, with no reason asked.

Source: US-06, US-34, ADR-006

#### Scenario: A reminder logged

- **WHEN** staff press „Erinnerung erfassen" for a household with two reminders so far
- **THEN** its reminder count reads 3

#### Scenario: Twice in one session

- **WHEN** a reminder was already logged for the household in the running session
- **THEN** no second one is offered, and one sent from a stale screen is refused with „Die
  Erinnerung ist bereits erfasst."

#### Scenario: A certificate that is still valid

- **WHEN** a household's certificate is still valid
- **THEN** no reminder is offered, and one sent from a stale screen is refused with „Der Nachweis ist
  noch gültig."

### Requirement: Renewing a certificate resets the reminders

„Neuer Nachweis" SHALL record a new certificate, with a type and an end date, and save it with
„Nachweis speichern". It SHALL be offered in the record at any time for a household that is not
archived, and at the counter while the certificate has expired. The new certificate SHALL be added
beside the earlier ones, never replacing them. The reminder count SHALL return to 0 in the same
save.

Source: US-06, US-16, ADR-006

#### Scenario: Renewed at the counter

- **WHEN** a household with three reminders brings a new certificate and staff save it
- **THEN** the certificate shows the new end date, the reminder count reads 0, and „Nachweis
  gespeichert." is shown

### Requirement: A renewal cannot end in the past

A renewal whose end date lies before today SHALL be refused with „„Gültig bis“ liegt in der
Vergangenheit.", and nothing SHALL be saved. An end date of today SHALL be accepted, since the
certificate is valid through that day. A renewal SHALL write an audit entry with no reason asked.

Source: US-06

#### Scenario: Ending yesterday

- **WHEN** staff renew with an end date of yesterday
- **THEN** the renewal is refused with „„Gültig bis“ liegt in der Vergangenheit."

#### Scenario: Ending today

- **WHEN** staff renew with an end date of today
- **THEN** the renewal is saved

#### Scenario: Ending tomorrow

- **WHEN** staff renew with an end date of tomorrow
- **THEN** the renewal is saved

### Requirement: DF maintain the list of certificate types

The settings SHALL hold a list „Arten des Nachweises", edited with „Art hinzufügen", „Art entfernen"
and „Arten speichern", and kept apart from the dated settings history. A label SHALL be trimmed, not
blank and at most 80 characters. Two labels the same once case, umlauts and accents are ignored SHALL
be refused as one. The list SHALL be kept in alphabetical order and MAY be empty.

Source: US-33, ADR-019

#### Scenario: A duplicate

- **WHEN** the list holds „Jobcenter" and DF add „JOBCENTER" and save
- **THEN** nothing is saved and „„JOBCENTER“ steht bereits in der Liste." is shown

#### Scenario: An empty list

- **WHEN** DF remove every type and save
- **THEN** the list is empty, and the forms offer only „Sonstiges"

### Requirement: Every type field offers the list and „Sonstiges"

Every field asking for „Art des Nachweises" SHALL be a drop-down of the configured types followed by
„Sonstiges", opening on „Bitte auswählen". That covers registration, renewal in the record and at
the counter, and both waiting-list forms. „Sonstiges" SHALL reveal „Welche Art?", whose text is
stored as the type and SHALL NOT be added to the list. A blank „Welche Art?" SHALL be refused.

Source: US-33

#### Scenario: A type that is not on the list

- **WHEN** staff choose „Sonstiges", type „Wohngeldbescheid" and save
- **THEN** the certificate's type is „Wohngeldbescheid", and the list „Arten des Nachweises" is
  unchanged

#### Scenario: A pre-filled type no longer on the list

- **WHEN** a form is filled in from a waiting-list entry whose type has since been removed from the
  list
- **THEN** „Sonstiges" is chosen and „Welche Art?" holds the stored type

### Requirement: Editing the list changes no saved certificate

Removing or re-spelling a type in the list SHALL NOT alter, hide or invalidate any certificate or
waiting-list entry already saved with it. Each SHALL keep showing the type stored on the day. Adding
or removing a type SHALL write one audit entry naming the labels added and removed. A re-spelling
that adds or removes no type SHALL be saved without one. A save that changes nothing SHALL write
nothing.

Source: US-33, ADR-019

#### Scenario: A type removed

- **WHEN** DF remove „Rentenbescheid" from the list while households hold certificates of that type
- **THEN** those households' certificates still read „Rentenbescheid"

#### Scenario: A re-spelling

- **WHEN** DF correct „jobcenter" to „Jobcenter" and save
- **THEN** the drop-downs offer „Jobcenter" and no audit entry is written
