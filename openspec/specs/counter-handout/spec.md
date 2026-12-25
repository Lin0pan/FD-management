# counter-handout Specification

## Purpose

The counter during a distribution session („Ausgabe", `/ausgabe`): looking one household up, the
verdict on whether it may collect, recording the hand-out with its payment, correcting or removing it
while the session runs, and the session's household list with the group tally. What the amounts are
is `pricing-and-allowances`; the session itself is `distribution-sessions`.

## Requirements

### Requirement: Looking a household up

While a session runs, the counter SHALL take a customer number (`50`) or a card number (`50k3`) in
„Kundennummer" and look it up with „Nachschlagen". It SHALL find whoever holds that number now. Any
other input SHALL be refused with „Keine Kunden- oder Kartennummer. Beispiel: 50 oder 50k3.". Looking
up SHALL write nothing.

Source: US-04, US-30, US-34

#### Scenario: A vacated number

- **WHEN** staff look up a number nobody holds, even one a household has just moved away from
- **THEN** the verdict is „Nummer nicht gefunden", with nothing said about who held it

#### Scenario: An old card of a reused number

- **WHEN** staff look up `66k2`, printed for a household archived since, and 66 is held by another
- **THEN** the household now holding 66 is shown

### Requirement: Exactly one verdict, in a fixed order

Every lookup SHALL give exactly one verdict, the first that applies, in this order:

1. „Nummer nicht gefunden";
2. „Archiviert";
3. „Gesperrt", with the block reason;
4. „Falsche Gruppe", when the session does not serve the household's group;
5. „Karte ungültig", when an older card than its current one was typed;
6. „Bereits ausgegeben · <Uhrzeit> Uhr";
7. „Nachweis abgelaufen";
8. „Ausgabe frei".

Source: US-04, US-08, US-25, US-34

#### Scenario: Blocked and in the wrong group

- **WHEN** a blocked „Rot" household is looked up at a „Blau" session
- **THEN** the verdict is „Gesperrt"

#### Scenario: An outdated card

- **WHEN** staff type `50k3` and the household on 50 now holds `50k4`
- **THEN** the verdict is „Karte ungültig"

#### Scenario: A bare number never reads as an outdated card

- **WHEN** staff type `50` for that household
- **THEN** the verdict is about its current card

### Requirement: Which verdicts allow serving

„Ausgabe frei" and „Nachweis abgelaufen" SHALL allow serving: an expired certificate is served, and
its renewal is a conversation. Every other verdict SHALL refuse it. A refusal SHALL record nothing
and change nothing about the household. The verdict SHALL be stated as a word with an icon, except
„Ausgabe frei", which the serve button carries.

Source: US-04, US-06, US-41

#### Scenario: Turned away for the wrong group

- **WHEN** a „Rot" household comes to a „Blau" session
- **THEN** it cannot be served, and nothing is recorded for it

### Requirement: What the counter shows about the household

After a lookup the counter SHALL show, without a further click: name, number, group, card, status,
counts, eggs, the amount to pay, „Saldo", the campaign checkbox, „Letzte Ausgabe", the no-show count,
the certificate's end date and reminders, the note and the block reason. An outdated card SHALL add
„Karte <Nr> ist veraltet — gedruckt: <Zahlen>. Es gelten die heutigen Zahlen.", and the household is
still served.

Source: US-04, US-13, US-41, US-45

#### Scenario: Last served today

- **WHEN** a household was served at 14:05 in the running session and is looked up again
- **THEN** „Letzte Ausgabe" reads „heute, 14:05 Uhr"

#### Scenario: Never served

- **WHEN** a household that was never served is looked up
- **THEN** „Letzte Ausgabe" reads „noch keine"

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

### Requirement: Recording a hand-out

„Ausgabe erfassen" SHALL record the hand-out with its price and the amount in „Gezahlt (von
<Betrag>)". „Gezahlt" SHALL open on the amount to pay and SHALL take any amount of 0,00 € or more.
The button SHALL be enabled only when the verdict allows serving and the number field still holds the
number that was looked up. The system SHALL check every rule again on recording, whatever the
screen sent. Recording SHALL write an audit entry.

Source: US-05, US-29, US-41, ADR-006

#### Scenario: Paid less than asked

- **WHEN** 4,00 € is asked and staff change „Gezahlt" to 2,00 € and record
- **THEN** the hand-out is recorded with 2,00 € paid, and the balance falls by the difference

#### Scenario: The number field was edited

- **WHEN** staff look up 50 and then type 51 without pressing „Nachschlagen"
- **THEN** „Ausgabe erfassen" cannot be pressed

#### Scenario: Not a valid amount

- **WHEN** staff type `vier` into „Gezahlt"
- **THEN** nothing is recorded and „Kein gültiger Betrag, z. B. 4,00." is shown

### Requirement: Paying more than asked is confirmed

An amount above the amount asked SHALL be recorded only after the question „<Betrag> statt <Betrag>
— wirklich so buchen? <Betrag> bleiben als Guthaben stehen." is confirmed with „Ja, Betrag so
buchen". The system SHALL enforce this whatever the screen sent. An amount below needs no
confirmation.

Source: US-29

#### Scenario: Paying ahead

- **WHEN** 4,00 € is asked and staff enter 10,00 €
- **THEN** „10,00 € statt 4,00 € — wirklich so buchen? 6,00 € bleiben als Guthaben stehen." is asked
  before anything is recorded

### Requirement: Nothing is paid at a free session

At a free session, „Gezahlt" SHALL show 0,00 € and SHALL NOT be editable. Any other amount sent SHALL
be refused with „Bei einer kostenlosen Ausgabe wird kein Geld erfasst.".

Source: US-47, ADR-025

#### Scenario: An amount sent anyway

- **WHEN** an amount of 2,00 € reaches the system for a free session
- **THEN** it is refused and nothing is recorded

### Requirement: After recording, the counter is ready for the next household

A recorded hand-out SHALL clear the household from the screen and leave the number field empty and
focused. The confirmation „Ausgabe für #<Nr> <Name> erfasst — <Betrag> um <Uhrzeit> Uhr." SHALL stand
at the top with „Korrigieren" leading back to that household, until the next lookup. It SHALL NOT
state the balance. A refusal or the overpayment question SHALL leave the household on screen.

Source: US-32, US-41

#### Scenario: The next household

- **WHEN** staff record a hand-out for #50 Erika Muster at 14:05 with 4,00 €
- **THEN** the screen reads „Ausgabe für #50 Erika Muster erfasst — 4,00 € um 14:05 Uhr." and the
  number field is empty

### Requirement: Once per session

A household SHALL be served at most once per session. Looked up again, it SHALL be shown with
„Bereits ausgegeben", its hand-out and the controls to correct it, and no second hand-out SHALL be
offered. A second recording reaching the system SHALL be refused with „Dieser Haushalt hat bereits
etwas erhalten.".

Source: US-34, US-32

#### Scenario: Two workstations, one household

- **WHEN** a household is served on one workstation while the other still offers „Ausgabe erfassen"
- **THEN** the second recording is refused with „Dieser Haushalt hat bereits etwas erhalten."

### Requirement: Correcting or removing a hand-out

While its own session runs, a reopened one included, a hand-out SHALL be correctable with „Betrag
speichern" („Betrag gespeichert."), under the same overpayment rule judged against what that session
asked. It SHALL also be removable with „Eintrag entfernen", whose confirmation states „Eintrag
entfernen? Saldo danach: <Saldo>.". Both SHALL write an audit entry.

Source: US-34, US-29, ADR-006

#### Scenario: Removed

- **WHEN** staff remove a hand-out and confirm with „Ja, entfernen"
- **THEN** „Eintrag entfernt." is shown and the household can be served again in this session

### Requirement: A closed session's hand-outs cannot change

Once its session has ended, a hand-out SHALL NOT be corrected or removed. A change sent from a stale
screen SHALL be refused with „Diese Ausgabe ist beendet. Der Eintrag kann nicht mehr geändert
werden.". Reopening the session (`distribution-sessions`) is the only way back. The household's
history SHALL say „Korrekturen sind nur möglich, solange die Ausgabe läuft.".

Source: US-34, US-29

#### Scenario: After the session ended

- **WHEN** the session has ended and a correction is sent from a screen opened before
- **THEN** it is refused with „Diese Ausgabe ist beendet. Der Eintrag kann nicht mehr geändert
  werden."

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

### Requirement: The group tally

Above the household list, the counter SHALL state how many households of each group served have
collected, out of how many could: „<n> von <m> Haushalten abgeholt" for one group, or per group when
both are served. Blocked households SHALL count among those who could only once they have collected,
so the first figure never exceeds the second. A group without households SHALL say so.

Source: US-23, US-34

#### Scenario: Both groups served

- **WHEN** a session serves „Rot und Blau" and 10 of 50 „Rot" and 5 of 48 „Blau" households collected
- **THEN** the tally reads „10 von 50 Rot · 5 von 48 Blau abgeholt"

#### Scenario: A blocked household

- **WHEN** a group has 40 households, one of them blocked and not served
- **THEN** the tally counts 39 that could collect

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
