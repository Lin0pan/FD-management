# backup-restore Specification

## Purpose

„Datensicherung" on „Einstellungen": DF download a copy of the whole register, are reminded when one
is due, and can bring a copy back. A restore is checked first and swapped in at the next start of the
software, after the current register has been set aside. How it is built is ADR-026; this spec states
what DF see and what is kept.

## Requirements

### Requirement: Taking a backup

„Jetzt sichern" SHALL download one consistent copy of the whole register, named
`fd-backup_<JJJJ-MM-TT>_<HH-MM>_v<Version>.db` in German time. A copy SHALL only be handed out after
passing the same check a restore applies. One that fails SHALL NOT be handed out, and „Die Sicherung
konnte nicht erstellt werden." SHALL be shown. The section SHALL show „Letzte Sicherung: <Zeitpunkt>"
or „Noch keine Sicherung".

Source: US-48, ADR-026

#### Scenario: A backup downloaded

- **WHEN** DF press „Jetzt sichern" on 03.11.2026 at 14:05
- **THEN** a file `fd-backup_2026-11-03_14-05_v<Version>.db` is downloaded, and the section reads
  „Letzte Sicherung:" with that time

### Requirement: A backup is recorded once it has arrived

The backup file SHALL carry its own audit entry for its creation. The live register SHALL record the
backup only once the browser has received the whole file, so an interrupted download is not counted
as a backup.

Source: US-48, ADR-026

#### Scenario: An interrupted download

- **WHEN** a download breaks off before the file has arrived
- **THEN** „Letzte Sicherung" still shows the backup before

### Requirement: The backup reminder

A backup SHALL be due when none was ever taken, or when a session has ended since the last one. A
running session SHALL NOT count, and a free one counts like any other. While one is due, „Start" and
„Ausgabe", beside the session that ended last, SHALL show „Noch keine Sicherung." or „Letzte
Sicherung <wann>, seitdem <n> Ausgaben." with „Jetzt sichern". Otherwise nothing SHALL be shown.

Source: US-48

#### Scenario: Never backed up

- **WHEN** no backup was ever taken
- **THEN** „Start" shows „Noch keine Sicherung." with „Jetzt sichern"

#### Scenario: A session since the last backup

- **WHEN** the last backup was nine days ago and one session has ended since
- **THEN** „Start" shows „Letzte Sicherung vor 9 Tagen, seitdem 1 Ausgabe."

#### Scenario: Backed up after the last session

- **WHEN** DF take a backup after the last session ended
- **THEN** „Start" shows no reminder

### Requirement: Checking a backup changes nothing

Under „Sicherung einspielen", „Sicherungsdatei auswählen" and „Prüfen" SHALL check a file without
changing anything or writing to the audit log. A good file SHALL be summarised as „Stand vom
<Zeitpunkt> · <n> Haushalte · letzte Ausgabe am <Datum>", with „Datum unbekannt" or „noch keine
Ausgabe" where needed, plus how many database changes would be applied. „Abbrechen" SHALL drop the
check, also unlogged.

Source: US-48, ADR-026

#### Scenario: A good file

- **WHEN** DF check a backup of 12.10.2026 with 238 households, last served on 10.10.2026
- **THEN** „Stand vom 12.10.2026, 14:05 · 238 Haushalte · letzte Ausgabe am 10.10.2026" is shown

### Requirement: Unsuitable files are refused at the check

A file SHALL be refused, with nothing changed, when it is not a backup of this software („Diese
Datei ist keine Sicherung dieser Software."), is damaged, comes from a newer version, has a history
that does not fit this version, or cannot be brought up to it. Each case SHALL have its own German
message.

Source: US-48, ADR-026

#### Scenario: A file from a newer version

- **WHEN** DF check a backup made by a newer version of the software
- **THEN** „Diese Sicherung stammt aus einer neueren Version der Software und kann hier nicht
  eingespielt werden." is shown and nothing changes

### Requirement: A restore is confirmed by name and only for the file checked

After a good check, the section SHALL warn „Alles, was danach eingegeben wurde, geht verloren." and
offer „Stand vom <Datum> einspielen". Only that button SHALL stage the restore, and only for the very
file that was checked. A restore SHALL be refused while a session runs, with „Während einer laufenden
Ausgabe kann keine Sicherung eingespielt werden.". Staging SHALL write an audit entry.

Source: US-48, ADR-026

#### Scenario: During an afternoon

- **WHEN** a session is running and DF confirm a restore
- **THEN** it is refused with „Während einer laufenden Ausgabe kann keine Sicherung eingespielt
  werden."

#### Scenario: The checked file has gone

- **WHEN** the checked file is no longer available when DF confirm
- **THEN** „Die geprüfte Sicherung liegt nicht mehr bereit. Bitte die Datei noch einmal prüfen." is
  shown

### Requirement: A restore is swapped in at the next start

A staged restore SHALL be swapped in at the next start of the software, after the current register
has been copied aside as a safety copy. Only the three newest safety copies SHALL be kept. The
software SHALL restart by itself where it can („Die Software startet neu und spielt sie ein …"), and
otherwise ask for a restart by hand. Afterwards „Die Sicherung ist eingespielt." SHALL be shown.

Source: US-48, ADR-026

#### Scenario: Restored

- **WHEN** DF stage a restore and the software restarts
- **THEN** the register is the backup's, the previous register is kept as a safety copy, and „Die
  Sicherung ist eingespielt." is shown

### Requirement: A waiting restore blocks sessions and can be discarded

While a staged restore waits for the next start, starting or reopening a session SHALL be refused,
and „Einstellungen" SHALL say a checked backup is waiting, with „Wartende Sicherung verwerfen".
Discarding it SHALL write an audit entry. A failed swap SHALL be shown with its reason until the file
is discarded or a later start succeeds, and the current register SHALL stay in force.

Source: US-48, ADR-026

#### Scenario: Starting a session while a restore waits

- **WHEN** a restore is staged and staff try to start a session
- **THEN** it is refused, naming the waiting backup and how to proceed

#### Scenario: A failed swap

- **WHEN** the swap fails because no safety copy could be made
- **THEN** „Einstellungen" says the restore failed, gives that reason, and the previous register is
  still in use
