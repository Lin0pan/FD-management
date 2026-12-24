# customer-numbers-and-groups Specification

## Purpose

The customer number is a household's slot in DF's register of `1..N` places, and its parity decides
which of the two groups, „Rot" or „Blau", the household collects with. This spec owns which numbers
are free, how a group is recommended, how a number is chosen at registration and how a household is
moved to another one. The card a move prints is `customer-cards`. The quota N is a setting
(`policy-settings`).

## Requirements

### Requirement: A customer number is a slot, not an identity

A customer number SHALL be one of the slots `1..N`, where N is the quota in force. An active or
blocked household SHALL hold its slot. An archived household SHALL keep the number it held as
history but SHALL NOT hold the slot, so the number is free for another household. A household's
identity SHALL never be its number.

Source: US-01, US-10, US-24, ADR-008

#### Scenario: Archiving frees the number

- **WHEN** the household on 37 is archived
- **THEN** 37 is offered to the next registration, and the archived record still shows 37

#### Scenario: A blocked household keeps its number

- **WHEN** the household on 37 is blocked
- **THEN** 37 is not offered to anyone else

### Requirement: The number decides the group

An even customer number SHALL be in „Blau" and an odd one in „Rot". Nothing else SHALL decide a
group, and the group SHALL be worked out wherever it is shown, never stored. The rule SHALL hold for
every household, active, blocked or archived, and on every route to a number.

Source: US-31, ADR-017

#### Scenario: Even and odd

- **WHEN** households hold the numbers 36 and 37
- **THEN** the household on 36 is in „Blau" and the one on 37 in „Rot"

#### Scenario: A move to the other parity changes the group

- **WHEN** the household on 37 is moved to 38
- **THEN** it is in „Blau" from then on

### Requirement: The recommended group

At registration the recommended group SHALL be the smaller of the two that still has a free number,
counted over the households holding a number. A group with no free number SHALL never be
recommended. When both are the same size, „Rot" SHALL be recommended. No warning SHALL be raised
when the two groups drift apart.

Source: US-31, US-01

#### Scenario: The smaller group

- **WHEN** „Rot" holds 118 households and „Blau" 121, and both have free numbers
- **THEN** „Rot" is recommended

#### Scenario: The smaller group is full

- **WHEN** „Blau" is the smaller group but has no free number left, and „Rot" has one
- **THEN** „Rot" is recommended

#### Scenario: A tie

- **WHEN** both groups hold the same number of households and both have free numbers
- **THEN** „Rot" is recommended

### Requirement: Group first, then number, at registration

The section „Zuordnung" SHALL offer „Gruppe" first, with the recommended group chosen. Below it,
„Kundennummer" SHALL list that group's free numbers in ascending order, opening on the lowest. Choosing
the other group SHALL re-list the numbers and open on that group's lowest. Beside the choice SHALL
stand „Vorschlag: <Gruppe> · Aktuell: Rot n, Blau m Haushalte".

Source: US-31, US-24, US-01

#### Scenario: Opening on the recommendation

- **WHEN** „Rot" is recommended and its free numbers are 5, 9 and 41
- **THEN** „Rot" is chosen and „Kundennummer" offers 5, 9 and 41, opening on 5

#### Scenario: Switching group

- **WHEN** staff choose „Blau", whose free numbers are 12 and 40
- **THEN** „Kundennummer" offers 12 and 40, opening on 12

### Requirement: A full group cannot be chosen

A group with no free number SHALL be shown but SHALL NOT be choosable. It SHALL carry the reason, „In
<Gruppe> ist keine Nummer mehr frei.", and SHALL never show an empty list of numbers. A household
that cannot go into one group SHALL go into the other. It SHALL NOT be sent to the waiting list
while any slot is free.

Source: US-31

#### Scenario: One group full

- **WHEN** „Blau" has no free number and „Rot" has some
- **THEN** „Blau" cannot be chosen, „In Blau ist keine Nummer mehr frei." stands beside it, and the
  household can be registered in „Rot"

### Requirement: Free numbers are counted per group

Wherever the register's capacity is shown, at registration and in the record's „Gruppe und
Kundennummer", the free numbers SHALL be counted per group: „Noch frei — Rot: n, Blau: m". A group
can be full while the register is not. On a full register the line SHALL NOT be shown.

Source: US-31, ADR-017

#### Scenario: Capacity at registration

- **WHEN** „Rot" has 3 free numbers and „Blau" none
- **THEN** the registration form shows „Noch frei — Rot: 3, Blau: 0"

### Requirement: The number chosen is the number stored

A registration SHALL store exactly the number chosen, never a different one. A chosen number that a
household holding a slot has taken meanwhile, or that lies outside `1..N`, SHALL be refused with
„Kundennummer <n> ist nicht mehr frei. Bitte eine andere wählen.", and nothing SHALL be written.
After the refusal the form SHALL keep everything typed and offer the numbers that are free now.

Source: US-24

#### Scenario: Taken while the form was open

- **WHEN** staff choose 5 and another workstation registers a household on 5 first
- **THEN** the registration is refused with „Kundennummer 5 ist nicht mehr frei. Bitte eine andere
  wählen.", the form keeps what was typed, and 5 is no longer offered

#### Scenario: The quota lowered while the form was open

- **WHEN** staff choose 238 and the quota is lowered to 230 before they save
- **THEN** the registration is refused with the same sentence and nothing is written

### Requirement: Moving a household to another number

In the record's „Gruppe und Kundennummer", an active or blocked household SHALL be movable to any
free number, at any time and with no reason asked. The numbers offered SHALL be the free ones plus
the household's own, ascending and opening on its own. An archived household SHALL NOT be movable.
Moving SHALL issue a new card in the same act (`customer-cards`).

Source: US-30, US-31, ADR-016

#### Scenario: A blocked household is moved

- **WHEN** staff move a blocked household from 37 to 12
- **THEN** it holds 12, is in „Blau" and is still blocked

#### Scenario: No other number free

- **WHEN** no number but the household's own is free
- **THEN** only its own number is offered, beside „Zurzeit ist keine andere Kundennummer frei."

### Requirement: A move is confirmed with its consequences

„Kundennummer ändern" SHALL first show what the move will do: „Neue Kundennummer <n>, Gruppe
<Gruppe>, neue Karte <Kartennummer>." Only „Kundennummer jetzt ändern" SHALL carry it out. Afterwards
the record SHALL state the same three facts and show the new number and card at its top. The old
number SHALL be free for the next registration at once.

Source: US-30, US-31

#### Scenario: Confirming a move

- **WHEN** staff choose 23 for the household on 5, and the next card on 23 is `23k6`
- **THEN** the confirmation reads „Neue Kundennummer 23, Gruppe Rot, neue Karte 23k6."

#### Scenario: The old number is free at once

- **WHEN** the move from 5 to 23 is confirmed
- **THEN** a registration opened afterwards may choose 5

### Requirement: A move that would break the register writes nothing

Moving SHALL be refused, with nothing written (no number, no card, no audit entry), when the number
chosen is the household's own, is held by another household that holds a slot, or lies outside
`1..N`. The same SHALL apply when the household was archived meanwhile. Two households SHALL NOT
swap numbers in one step. After a refusal, the numbers offered SHALL be current.

Source: US-30

#### Scenario: The household's own number

- **WHEN** staff save the number the household on 37 already holds
- **THEN** it is refused with „Der Haushalt hat bereits die Kundennummer 37."

#### Scenario: Taken meanwhile

- **WHEN** another workstation registers a household on the chosen number first
- **THEN** the move is refused, nothing is written, and the number is no longer offered

### Requirement: Nothing else moves with the number

A move SHALL change the number, the group with it, and the card. The household's identity, names,
address, members, certificate and reminder count, notes, status and block reason SHALL stay as they
were. So SHALL its hand-out history and the balance worked out from it.

Source: US-30, US-31

#### Scenario: History stays with the household

- **WHEN** a household with three hand-outs and a credit of 2,00 € is moved to another number
- **THEN** its record shows the same three hand-outs and the same credit

### Requirement: A household above a lowered quota keeps its number

A household whose number lies above a quota lowered since SHALL keep that number and SHALL never be
forced to move. In the record its own number SHALL still be offered, and it SHALL be movable down
into `1..N`. Saving that same number SHALL be refused as the household's own, not as out of range.

Source: US-30, US-14, US-31

#### Scenario: Parked above the quota

- **WHEN** the quota is lowered to 230 while a household holds 236
- **THEN** it keeps 236, and its record offers 236 and the free numbers up to 230

### Requirement: A move is audited with both numbers

A move SHALL write an audit entry naming the number it moved from and the number it moved to. When
the parity changed, the entry SHALL also name both groups. No reason SHALL be asked for. The card the
move printed SHALL be recorded as a card issue of its own (`customer-cards`).

Source: US-30, US-31, ADR-006

#### Scenario: A move across groups

- **WHEN** the household on 37 is moved to 106
- **THEN** the audit entry names 37 and 106 and the groups „Rot" and „Blau"

#### Scenario: A move within a group

- **WHEN** the household on 37 is moved to 39
- **THEN** the audit entry names 37 and 39 and no group
