# distribution-sessions Specification

## Purpose

The distribution session („Ausgabe"): the afternoon that actually took place, started and ended by
staff, serving one group or both. Every hand-out and every certificate reminder belongs to exactly
one session, never to a calendar day. This spec owns starting, ending, discarding and reopening a
session, the receipt taken when it ends, and the overview „Ausgabetermine". What happens at the
counter during a session is `counter-handout`.

## Requirements

### Requirement: Starting a session

Between sessions, „Ausgabe" SHALL offer „Ausgabe starten" with „Gruppen": „Rot", „Blau" or „Rot und
Blau". The choice SHALL open on a proposal: the group not served last time, both when both were, and
none when no session exists yet. Choosing otherwise SHALL need no reason and raise no warning.
Starting with no group SHALL be refused with „Bitte eine Gruppe auswählen.".

Source: US-34, US-36

#### Scenario: The proposal alternates

- **WHEN** the last session served „Rot"
- **THEN** „Blau" is proposed

#### Scenario: After a merged afternoon

- **WHEN** the last session served „Rot und Blau"
- **THEN** „Rot und Blau" is proposed again

#### Scenario: The very first session

- **WHEN** no session has ever been held
- **THEN** no group is proposed

### Requirement: One session at a time

At most one session SHALL run at a time, on every workstation alike. A second start SHALL be refused
with „Es läuft bereits eine Ausgabe. Bitte die Seite neu laden.". The groups of a running session
SHALL NOT be changeable. A session SHALL NOT start while a checked backup waits to be restored
(`backup-restore`).

Source: US-34, US-48

#### Scenario: Two workstations

- **WHEN** a session is started on one workstation while the other still shows „Ausgabe starten"
- **THEN** starting on the second is refused with „Es läuft bereits eine Ausgabe. Bitte die Seite
  neu laden."

### Requirement: Starting writes nothing to the audit log

Starting a session SHALL write no audit entry, so a session that is discarded leaves no trace. The
ending of a session SHALL be the entry that records it.

Source: US-34, ADR-020

#### Scenario: Started and discarded

- **WHEN** a session is started and then discarded
- **THEN** the audit log holds no entry for it

### Requirement: A free session is chosen at the start

„Ausgabe starten" SHALL offer „Kostenlose Ausgabe", unticked by default, with „Es wird kein Geld
erfasst. Lässt sich nach dem Start nicht mehr ändern.". Whether a session is free SHALL be fixed at
the start and never changed, not by reopening either. While it runs, the counter and the Start screen
SHALL state „Kostenlose Ausgabe". A free session SHALL otherwise behave like any other.

Source: US-47, ADR-025

#### Scenario: Started free

- **WHEN** staff tick „Kostenlose Ausgabe" and start the session
- **THEN** the counter's header states „Kostenlose Ausgabe" until the session ends

### Requirement: A session belongs to the afternoon, not the calendar

A hand-out or reminder SHALL belong to the session running when it was recorded, and to no other.
A session running past midnight SHALL be one session, and a second session on the same day SHALL be
another. No screen SHALL state a week's colour or the date of the next distribution. Serving both
groups SHALL be the only way to merge them.

Source: US-34, US-36, ADR-020

#### Scenario: Two sessions on one day

- **WHEN** a morning session ends and an afternoon session is started the same day
- **THEN** a household served in the morning can be served again in the afternoon

### Requirement: Ending a session

Only a person SHALL end a session: nothing SHALL end one at midnight, after a time, or when another
starts. „Ausgabe beenden" SHALL first state „<n> Haushalte versorgt, <Betrag> eingenommen.", or „<n>
Haushalte versorgt, kostenlose Ausgabe." for a free one. Only „Ja, Ausgabe beenden" SHALL end it.
No figure SHALL be given for households that did not come.

Source: US-34, US-47

#### Scenario: Ending an afternoon

- **WHEN** 34 households were served and 98,00 € taken, and staff open „Ausgabe beenden"
- **THEN** „34 Haushalte versorgt, 98,00 € eingenommen." is shown above „Ja, Ausgabe beenden"

### Requirement: Ending writes one audit entry

Ending a session SHALL write one audit entry naming its start, the groups served, whether it was
free, the number of households served and the total taken. After ending, the hand-outs of the session
SHALL be closed to correction.

Source: US-34, US-47, ADR-006

#### Scenario: The entry for an ended session

- **WHEN** a free session for „Rot" with 12 households is ended
- **THEN** the audit log holds one entry naming its start, „Rot", that it was free and the 12
  households

### Requirement: Discarding a session started by mistake

A running session holding no hand-out and no reminder SHALL be discardable with „Ausgabe verwerfen",
confirmed by „Ja, verwerfen" under „Diese Ausgabe wird verworfen.". It SHALL write no audit entry and
SHALL appear on no screen afterwards. One holding anything SHALL be refused with „An dieser Ausgabe
wurde bereits etwas erfasst. Bitte sie stattdessen beenden.".

Source: US-34, ADR-020

#### Scenario: A session with a hand-out

- **WHEN** one household was served and staff try to discard the session
- **THEN** it is refused, and the session keeps running

### Requirement: Reopening the last session

The session that ended last SHALL be reopenable while none is running, with „Ausgabe wieder
öffnen". The confirmation reads „Die Einträge dieser Ausgabe werden wieder korrigierbar.", and a
„Grund" is required. Reopening SHALL write an audit entry carrying the reason. Every older session
SHALL stay closed for good. A session SHALL NOT be reopened while a checked backup waits to be
restored.

Source: US-34, US-35, US-48

#### Scenario: Reopened for a correction

- **WHEN** staff reopen the last session with the reason „Betrag falsch erfasst"
- **THEN** its hand-outs can be corrected again, and the audit entry names that reason

#### Scenario: An older session

- **WHEN** a session other than the one that ended last is chosen
- **THEN** no reopening is offered

#### Scenario: No reason

- **WHEN** staff confirm the reopening with „Grund" empty
- **THEN** it is refused with „Bitte einen Grund angeben."

### Requirement: Between sessions

While no session runs, „Ausgabe" SHALL show the start form and „Letzte Ausgabe" with „Begonnen:",
„Beendet:" and the summary of the session that ended last. It SHALL offer no lookup. A running
session SHALL be stated on „Ausgabe" and on the Start screen with „Ausgabe läuft" and a link „Zur
Ausgabe".

Source: US-34, US-41

#### Scenario: The counter between afternoons

- **WHEN** no session is running and staff open „Ausgabe"
- **THEN** they see „Ausgabe starten" and the last session's summary, and no number field

### Requirement: The receipt is taken when a session ends

Ending a session SHALL record, for every household served, how it stood at that instant: its number,
names, counts, card, certificate end date and reminder count. While a session runs, a reopened one
included, every correction to a household SHALL still reach what the session shows. Reopening SHALL
drop the receipt, and the next ending SHALL take it afresh.

Source: US-35, ADR-021

#### Scenario: Renamed after the afternoon

- **WHEN** a household served at an ended session is renamed afterwards
- **THEN** that session still shows the old name

#### Scenario: Corrected while it runs

- **WHEN** a household served at the running session is renamed before the session ends
- **THEN** the session shows the new name, during and after

### Requirement: The receipt names who was there

A receipt SHALL name the household actually served, even after its customer number was given to
another household. A household moved to another number while the session ran SHALL be recorded under
the new number and its group. The group and the card number on a receipt SHALL follow from the two
numbers it recorded. Price and payment SHALL stay on the hand-out itself.

Source: US-35, US-30, ADR-017, ADR-021

#### Scenario: A number reused later

- **WHEN** the household served on 37 is archived and 37 given to another household
- **THEN** the session still names the household that was served

### Requirement: The overview of sessions

„Ausgabetermine" SHALL list every session, newest first, with „Datum", „Gruppe(n)", „Haushalte" and
„Summe". A free session's sum SHALL read „kostenlos". A running session SHALL stand at the top, marked
„Läuft", with figures marked „vorläufig". No session SHALL ever be deleted. With none yet, the page
SHALL read „Es wurde noch keine Ausgabe erfasst.".

Source: US-37, US-47

#### Scenario: A running session in the list

- **WHEN** a session is running and staff open „Ausgabetermine"
- **THEN** it is the first row, marked „Läuft", and its figures are marked „vorläufig"

### Requirement: The detail of a session

„Ausgabe vom <Tag>" SHALL list the households served, each with „Nr.", „Name", „Karte", „Gruppe",
„Erw. + Kinder", „Nachweis bis", „Erinnerungen", „Preis" and „Gezahlt". It SHALL show neither absent
households nor the balance. An ended session SHALL show its receipt; a running one, the households as
they are now. It SHALL change nothing.

Source: US-37, US-35

#### Scenario: Nobody came

- **WHEN** a session in which nobody was served is opened
- **THEN** it reads „An dieser Ausgabe hat niemand etwas abgeholt."

### Requirement: Sessions ended before receipts existed

A session ended before receipts were taken SHALL say so with „Kein festgehaltener Stand — die
Tabelle zeigt die Haushalte, wie sie heute sind." and show the households as they are today, rather
than blanks.

Source: US-37, US-35

#### Scenario: An old session

- **WHEN** staff open a session that was ended without a receipt
- **THEN** the notice is shown above the households as they are today
