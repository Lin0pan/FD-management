# Spec Delta

## MODIFIED Requirements

### Requirement: A card number is never issued twice

A new card's index SHALL be one above the highest index ever issued under that customer number,
counting the cards of households that held the number before, unless staff choose a higher one at
registration or a number change requires one. A number that has never had a card SHALL start at `k1`
by default. A card number, once issued, SHALL never be issued again.

Source: US-25, US-02, US-30, US-55, ADR-008

#### Scenario: A fresh slot

- **WHEN** a household is registered on a number nobody has held, and staff leave „Kartennummer" as
  it is
- **THEN** its first card is `<n>k1`

#### Scenario: A number that was held before

- **WHEN** a household is registered on 66, whose previous holder was archived holding `66k3`, and
  staff leave „Kartennummer" as it is
- **THEN** its first card is `66k4`

#### Scenario: Counting on from a chosen index

- **WHEN** a household registered with `33k4` is issued its next card
- **THEN** that card is `33k5`

## ADDED Requirements

### Requirement: Choosing the first card's index

Below „Kundennummer", registration SHALL offer „Kartennummer": the chosen customer number and `k`,
fixed, followed by the index, which staff can change. It SHALL open on the next index of that number.
Choosing another number or group SHALL put it on the new number's next index. The first card SHALL
carry exactly the index shown.

Source: US-55

#### Scenario: Taking over an existing card

- **WHEN** staff choose 33, which never had a card, change „Kartennummer" from `33k1` to `33k4` and
  register the household
- **THEN** its valid card is `33k4`

#### Scenario: The suggestion follows the number

- **WHEN** staff have typed 4 for 33 and then choose 35, which never had a card
- **THEN** „Kartennummer" reads `35k1`

#### Scenario: Registering from the waiting list

- **WHEN** staff open the registration of an applicant on the waiting list
- **THEN** „Kartennummer" is offered in the same way

#### Scenario: Another field is refused

- **WHEN** staff typed 4 and the registration is refused for a blank „Straße"
- **THEN** „Kartennummer" still holds 4

### Requirement: Which index can be chosen

The index SHALL be a whole number from the number's next index to 99. Where the next index is itself
above 99, only that one SHALL be accepted. Anything else SHALL be refused with nothing written, and
„Kartennummer" marked.

Source: US-55, US-25

#### Scenario: Already issued

- **WHEN** `66k3` is the highest card issued under 66 and staff register a household there with 3
- **THEN** nothing is saved and „Kartennummer 66k3 ist nicht möglich. Möglich ist 66k4 bis 66k99." is
  shown

#### Scenario: The upper limit

- **WHEN** staff register a household on 33 with 99
- **THEN** its card is `33k99`

#### Scenario: Above the upper limit

- **WHEN** staff register a household on 33, which never had a card, with 100
- **THEN** nothing is saved and „Kartennummer 33k100 ist nicht möglich. Möglich ist 33k1 bis 33k99."
  is shown

#### Scenario: A run already past the limit

- **WHEN** `33k99` was issued to a household that has since been archived, and staff register another
  on 33 leaving „Kartennummer" as it is
- **THEN** its card is `33k100`

#### Scenario: Not a number

- **WHEN** staff type `k4` into „Kartennummer"
- **THEN** nothing is saved and the field is marked „Bitte nur die Zahl nach dem k eingeben."

#### Scenario: Left empty

- **WHEN** staff empty „Kartennummer" and press „Aufnehmen"
- **THEN** nothing is saved

#### Scenario: Issued while the form was open

- **WHEN** the form suggests `33k1`, and before staff save it a household is registered on 33 and
  archived again
- **THEN** the registration is refused and „Kartennummer" then reads `33k2`

### Requirement: The index is chosen only at registration

After registration no screen SHALL offer to change a card's number or to choose the index of a later
card.

Source: US-55, US-25

#### Scenario: Replacing a lost card

- **WHEN** staff replace the lost card `33k4`
- **THEN** „Neue Karte: 33k5." is stated, with no field to change it
