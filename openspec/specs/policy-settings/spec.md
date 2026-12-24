# policy-settings Specification

## Purpose

The policy values DF change without a new release, kept as dated versions on „Einstellungen": the
quota N, the prices per head, the Maximalpreis and the egg rule, with the history of every change.
What the values do is `pricing-and-allowances` and `customer-numbers-and-groups`. The other sections
of the screen belong to `certificates`, `campaign-reminders` and `backup-restore`.

## Requirements

### Requirement: Settings are dated versions, in force when saved

Every save SHALL add a new version of the policy values, stamped with the instant it was saved and
in force from that instant on. Staff SHALL NOT date a change themselves, forwards or backwards. No
version SHALL ever be overwritten or deleted. Whatever was in force at a given instant SHALL be the
latest version saved up to that instant.

Source: US-14, ADR-005

#### Scenario: A price change in the middle of an afternoon

- **WHEN** the price per grown-up is changed at 14:00 during a session
- **THEN** a hand-out recorded at 13:55 keeps the old price, and one recorded at 14:05 is priced at
  the new one

### Requirement: The editable values

„Mengen und Preise" SHALL offer „Höchstzahl der Kunden (N)", a whole number of at least 1; „Preis
je Erwachsenem" and „Preis je Kind", amounts of 0,00 € or more; „Maximalpreis je Ausgabe"; and the
egg rule „Eier". Amounts SHALL be typed in euros, e.g. 2,50. Nothing else SHALL be configurable,
including no portion allowance, no week colour and no reminder threshold.

Source: US-14, US-26, US-27, US-28, US-36, US-06

#### Scenario: An amount that is not one

- **WHEN** DF type `zwei` as „Preis je Kind" and save
- **THEN** nothing is saved and „„zwei“ ist kein Betrag wie 2,50." is shown

### Requirement: The Maximalpreis is optional

„Maximalpreis je Ausgabe" SHALL be optional. Left empty, there SHALL be no Maximalpreis, which the
history states as „kein Maximalpreis". A Maximalpreis of 0,00 € SHALL be allowed and SHALL be
distinct from none. No relation to the other values SHALL be required, so a Maximalpreis below the
price of one grown-up is allowed.

Source: US-26

#### Scenario: Empty and zero are different

- **WHEN** DF save once with „Maximalpreis je Ausgabe" empty and once with 0,00
- **THEN** the first version has no Maximalpreis and the second makes every hand-out cost 0,00 €

### Requirement: The egg rule

„Eier" SHALL be a list of steps, each „Ab wie vielen Personen" (a whole number of at least 1) and
„Eier" (a whole number of 0 or more). Rows SHALL be accepted in any order and always shown sorted by
the number of persons. An empty rule SHALL be allowed and SHALL read „Keine Stufen hinterlegt. Kein
Haushalt erhält Eier.".

Source: US-28, ADR-014

#### Scenario: Rows typed out of order

- **WHEN** DF type the rows „ab 5: 12", „ab 3: 6" and save
- **THEN** the rule is shown as „ab 3 Personen: 6 Eier", then „ab 5 Personen: 12 Eier"

### Requirement: An egg rule must rise step by step

A rule SHALL be refused, with nothing saved, when two rows name the same number of persons, or
when a larger household is given no more eggs than a smaller one. Beyond that, the numbers SHALL NOT
be judged: an egg count need not be a multiple of six, and a step from one person is allowed.

Source: US-28

#### Scenario: The same step twice

- **WHEN** DF save two rows both starting at 5 persons
- **THEN** nothing is saved and „Die Stufe ab 5 Personen steht doppelt." is shown

#### Scenario: Not more eggs for more people

- **WHEN** DF save „ab 3 Personen: 6 Eier" and „ab 5 Personen: 6 Eier"
- **THEN** nothing is saved, and the refusal names both rows

### Requirement: The quota cannot fall below the register

A quota below the number of households holding a customer number, active and blocked alike, SHALL
be refused with „Die Höchstzahl <N> liegt unter den <n> aktiven Kunden.", and nothing SHALL be saved.
Lowering the quota SHALL never force a household to move.

> **TODO:** The message says „aktiven Kunden" but blocked households count too — the same question
> as the group-balance TODO in `customer-list`.

Source: US-14, US-30, US-31

#### Scenario: Lowered below the register

- **WHEN** 214 households hold a number and DF save a quota of 200
- **THEN** nothing is saved and „Die Höchstzahl 200 liegt unter den 214 aktiven Kunden." is shown

#### Scenario: Lowered to exactly the register

- **WHEN** 214 households hold a number and DF save a quota of 214
- **THEN** the quota is saved

### Requirement: A change is audited, its reason optional

„Grund der Änderung (optional)" SHALL accept a reason and SHALL NOT require one. Every save SHALL
write an audit entry naming the values that changed, with the reason if one was given.

Source: US-14, ADR-006

#### Scenario: Saved without a reason

- **WHEN** DF raise the price per child and save without a reason
- **THEN** the change is saved, and the audit entry names the price per child as changed

### Requirement: The history of changes

„Änderungsverlauf" SHALL list every version, newest first, marking the one „aktuell gültig". Each
SHALL show „Geändert am" and what moved since the version before, as „<Wert>: <alt> → <neu>". The
egg rule's changes SHALL be listed row by row. The first version SHALL read „Erstkonfiguration", and
a save that changed no value SHALL read „Keine Änderung an den Werten".

Source: US-14, US-26, US-28

#### Scenario: An egg row changed

- **WHEN** DF change „ab 5 Personen" from 12 to 18 eggs
- **THEN** the history shows that row as „ab 5 Personen: 12 → 18 Eier"

#### Scenario: A Maximalpreis removed

- **WHEN** DF empty „Maximalpreis je Ausgabe" and save
- **THEN** the history shows the Maximalpreis going from its amount to „kein Maximalpreis"

### Requirement: Nothing works before the first version

While no version is in force, every screen that needs one SHALL say „Es sind noch keine
Einstellungen hinterlegt. Bitte die Grundeinstellungen einspielen." instead of guessing values. A
fresh installation SHALL be set up with one first version.

Source: US-14

#### Scenario: Before any version

- **WHEN** no settings version exists and staff open the counter
- **THEN** the message is shown and no household is priced

### Requirement: The seed values

A fresh installation SHALL start with one first version holding the seed values below, writing no
audit entry for it. Every seed but the egg rule is provisional and SHALL be confirmed with DF before
go-live. The egg rule is DF's own.

Source: US-14, US-26, US-28

#### Scenario: A fresh installation

- **WHEN** the software starts on an empty register
- **THEN** „Änderungsverlauf" shows one version, „Erstkonfiguration", holding:

| Value                   | Seed                                                   | Status      |
| ----------------------- | ------------------------------------------------------ | ----------- |
| Höchstzahl der Kunden N | 240                                                    | provisional |
| Preis je Erwachsenem    | 2,00 €                                                 | provisional |
| Preis je Kind           | 1,00 €                                                 | provisional |
| Maximalpreis je Ausgabe | 5,00 €                                                 | provisional |
| Eier                    | ab 3 Personen: 6, ab 5 Personen: 12, ab 8 Personen: 18 | confirmed   |
