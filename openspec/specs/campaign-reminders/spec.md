# campaign-reminders Specification

## Purpose

The „Aktionserinnerung": one checkbox per household, named by DF, for something every household
gets once, such as a Christmas bag handed out over several afternoons. DF create, rename and delete
it in the settings and tick households off at the counter or in the customer record. It is a note
to self. It changes nothing about serving, pricing, cards or sessions, and when a household was
ticked is not kept.

## Requirements

### Requirement: At most one reminder, created with a name

The settings section „Aktionserinnerung" SHALL, while no reminder exists, offer a field „Name"
(placeholder „z. B. Weihnachtstüte") and the button „Erstellen". The name SHALL be trimmed and
SHALL hold 1 to 40 characters. There SHALL never be more than one reminder at a time. Creating one
SHALL write nothing per household.

Source: US-40

#### Scenario: Creating a reminder

- **WHEN** no reminder exists and DF enter „Weihnachtstüte" and press „Erstellen"
- **THEN** the reminder „Weihnachtstüte" exists, and the section shows its progress, its date and
  „Umbenennen" and „Löschen" in place of „Erstellen"

#### Scenario: A blank name is refused

- **WHEN** DF press „Erstellen" with only spaces in „Name"
- **THEN** no reminder is created, and the field is marked as required

#### Scenario: A name longer than 40 characters is refused

- **WHEN** DF enter a name of 41 characters and press „Erstellen"
- **THEN** no reminder is created, a notice states the name is too long, and the typed name is kept

#### Scenario: A second reminder from a stale screen is refused

- **WHEN** a second workstation, still showing „Erstellen", creates a reminder while one already
  exists
- **THEN** nothing is created and „Es gibt bereits eine Erinnerung. Bitte die Seite neu laden." is
  shown

### Requirement: Which households take part

While a reminder exists, every active and every blocked household SHALL take part, including a
household registered after the reminder was created. Archived households and applicants on the
waiting list SHALL NOT take part. A household SHALL start unticked: no tick means „not yet",
without anything having been written for it. The tick SHALL be per household, not per person.

Source: US-40

#### Scenario: A household registered during the campaign

- **WHEN** a reminder exists and DF register a new household
- **THEN** that household takes part, unticked, and the progress's total grows by one

#### Scenario: An archived household takes no part

- **WHEN** a reminder exists and a household is archived
- **THEN** that household shows no checkbox and leaves both figures of the progress, even if it
  had been ticked

### Requirement: The settings show the progress

While a reminder exists, the section „Aktionserinnerung" SHALL show „x von y abgehakt" and
„erstellt am TT.MM.JJJJ". Here y SHALL be the number of households taking part and x the number of
those ticked off. A tick left on a household archived since SHALL count in neither figure, so x
can never exceed y.

Source: US-40

#### Scenario: Just created

- **WHEN** DF create a reminder on 11.10.2026 while 214 households are active or blocked
- **THEN** the section shows „0 von 214 abgehakt" and „erstellt am 11.10.2026"

#### Scenario: The progress follows the ticks

- **WHEN** 38 of the 214 households have been ticked off
- **THEN** the section shows „38 von 214 abgehakt"

### Requirement: Renaming keeps the ticks

While a reminder exists, DF SHALL be able to rename it with „Umbenennen", under the same rules as
for the name it was created with. Every tick SHALL be kept, and the new name SHALL label every
checkbox from then on. Submitting the name unchanged SHALL change nothing and SHALL write no audit
entry.

Source: US-40

#### Scenario: Renaming

- **WHEN** „Weihnachtstüte" has 38 ticks and DF rename it to „Ostertüte"
- **THEN** the checkboxes read „Ostertüte", the same 38 households are still ticked, and
  „Umbenannt." is shown

### Requirement: Deleting the reminder deletes every tick

„Löschen" SHALL open a confirmation reading „Erinnerung ‚<name>‘ löschen? n Häkchen gehen
verloren." („1 Häkchen geht verloren." for one), where n is the progress's x. Only the button
„Erinnerung löschen" SHALL carry it out, and no reason SHALL be asked for. Afterwards no checkbox
SHALL appear anywhere and every tick SHALL be gone. A reminder created later, even under the same
name, SHALL start every household unticked. There SHALL be no expiry date.

Source: US-40, ADR-023

#### Scenario: The confirmation names what is lost

- **WHEN** „Weihnachtstüte" has 38 ticks and DF open „Löschen"
- **THEN** „Erinnerung ‚Weihnachtstüte‘ löschen? 38 Häkchen gehen verloren." is shown beside
  „Erinnerung löschen"

#### Scenario: After deleting

- **WHEN** DF confirm with „Erinnerung löschen"
- **THEN** neither the counter nor any customer record shows the checkbox, and the settings offer
  „Erstellen" again

#### Scenario: Created again

- **WHEN** DF create „Weihnachtstüte" again after deleting it
- **THEN** the progress reads „0 von y abgehakt" and every household is unticked

### Requirement: The checkbox at the counter and in the record

While a reminder exists, a household taking part SHALL show one checkbox labelled with the
reminder's name at the counter, after it has been looked up, and in its customer record. The two
SHALL look the same. While no reminder exists, the counter SHALL show „keine Aktionserinnerung" in
the checkbox's place, and the record SHALL show nothing. An archived household SHALL show neither.

Source: US-40, US-41

#### Scenario: Shown at the counter

- **WHEN** a reminder „Weihnachtstüte" exists and the counter looks up an active household
- **THEN** a checkbox labelled „Weihnachtstüte" is shown among the household's tiles

#### Scenario: No reminder at the counter

- **WHEN** no reminder exists and the counter looks up an active household
- **THEN** „keine Aktionserinnerung" is shown in the checkbox's place

#### Scenario: A blocked household takes part

- **WHEN** a reminder exists and DF open a blocked household's record
- **THEN** the checkbox is shown and can be ticked

#### Scenario: An archived household

- **WHEN** a reminder exists and DF open an archived household's record
- **THEN** no checkbox is shown

### Requirement: Ticking saves at once, at any time

Changing the checkbox SHALL save immediately, without a button, a reason or a confirmation.
Unticking SHALL be as easy as ticking. It SHALL work with or without a running distribution
session, the tick belonging to the household and not to a session. Between afternoons it is
reached in the customer record.

Source: US-40

#### Scenario: Ticking in the record between afternoons

- **WHEN** no distribution session is running and DF tick the box in a household's record
- **THEN** the tick is saved, and survives a reload of the record

#### Scenario: Taking a tick back

- **WHEN** DF untick a ticked household's box
- **THEN** the household is unticked again, and the settings' x falls by one

### Requirement: An unticked box is prominent and blocks nothing

An unticked box SHALL be shown prominently, in an accent colour of its own and with a bell icon.
A ticked one SHALL be plain. No words beside the box SHALL claim that anything was or was not
received, since the reminder may be used for anything DF tick off. Neither state SHALL block, delay
or ask anything of serving: the verdict, the serve button and its keyboard flow are unchanged.

Source: US-40

#### Scenario: Unticked at the counter

- **WHEN** the counter looks up a household that is not yet ticked
- **THEN** its checkbox stands out in the reminder's accent with a bell icon, and the household can
  be served as usual

#### Scenario: Ticked

- **WHEN** DF tick the box
- **THEN** the accent and the bell disappear in the same page load

### Requirement: The reminder is independent of everything else

Serving a household SHALL neither tick its box nor ask about it. The reminder SHALL NOT change the
counter's verdict, the price, the egg allowance, the card or a distribution session's receipt.
Nothing SHALL record when a household was ticked. The customer list „Kunden verwalten" SHALL show
no column for it, but SHALL let staff filter by it (see `customer-list`).

Source: US-40, ADR-021, US-49

#### Scenario: Serving does not tick

- **WHEN** an unticked household is served at the counter
- **THEN** its box is still unticked

#### Scenario: Not on the receipt

- **WHEN** a session in which ticked households were served is ended
- **THEN** its receipt names no reminder and no tick

#### Scenario: Filtered by, never shown as a column

- **WHEN** a reminder is on and staff open „Kunden verwalten"
- **THEN** the filters offer the reminder, and the table has no column for it

### Requirement: A tick from a stale screen is refused

A tick SHALL be refused when the reminder it was made under no longer exists, so a screen left
open across deleting and creating a reminder never ticks into the newer one. The refusal SHALL read
„Diese Erinnerung gibt es nicht mehr. Bitte die Seite neu laden.". A tick for a household archived
since SHALL read „Dieser Kunde ist archiviert. Bitte die Seite neu laden.". A refused box SHALL
show the stored state again.

Source: US-40

#### Scenario: The reminder was deleted meanwhile

- **WHEN** a record was opened under „Weihnachtstüte", which was then deleted and created again,
  and DF now tick the box on that record
- **THEN** nothing is ticked, „Diese Erinnerung gibt es nicht mehr. Bitte die Seite neu laden." is
  shown, and the box shows its stored state

### Requirement: Creating, renaming and deleting are audited

Creating a reminder SHALL write an audit entry naming it. Renaming SHALL write one naming the old
and the new name. Deleting SHALL write one naming the reminder and the number of ticks deleted,
which is all that survives of a campaign.

> **TODO:** That count includes ticks on households archived since; the confirmation's x leaves
> them out. ADR-023 says DF are told „the number" first. Should the two agree?

Source: US-40, ADR-023, ADR-024

#### Scenario: A whole campaign in the log

- **WHEN** DF create „Weihnachtstüte", rename it to „Ostertüte", tick 38 households and delete it
- **THEN** the audit log holds three entries for it: created, renamed, and deleted with 38 ticks

### Requirement: A tick is not audited

Ticking a household off or taking the tick back SHALL write no audit entry. A tick set by mistake
is corrected by unticking it and leaves no trace.

Source: US-40, ADR-024

#### Scenario: Ticking writes nothing to the log

- **WHEN** DF tick a household off and untick it again
- **THEN** the audit log holds no entry for either
