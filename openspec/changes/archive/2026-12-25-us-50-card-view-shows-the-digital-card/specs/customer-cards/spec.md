## MODIFIED Requirements

### Requirement: The card view

„Kundenkarte" SHALL show the card as it was issued, which is what DF copy onto the paper card: the
card number, the name, the group of the number it was issued under, and „Erwachsene (ab 13 Jahren)"
and „Kinder (unter 13 Jahren)" as counted when it was issued. It SHALL show no price. It SHALL also
show the issue day, the reason, and the printed day or „noch nicht".

Source: US-02, US-39, US-13, US-50

#### Scenario: A card not yet printed

- **WHEN** staff open the card view of a household whose card is not yet printed
- **THEN** it shows the card number and the counts, no price, and „noch nicht" as printed day

#### Scenario: The counts it was issued with

- **WHEN** a card was issued for „Erwachsene: 1, Kinder: 2" and a child of that household has
  turned 13 since
- **THEN** the card view still shows 1 grown-up and 2 children

## ADDED Requirements

### Requirement: The card view says when the household no longer matches

Below the card, outside what DF copy, the card view SHALL say „Der Haushalt hat sich seit dieser
Karte geändert — heute <Zahlen>." with a link to „Karten neu ausstellen", where <Zahlen> are today's
counts as „Erwachsene: n, Kinder: m". It SHALL say so exactly for the households „Karten neu
ausstellen" lists, and say nothing otherwise. It SHALL offer no replacement of its own.

Source: US-50, US-13

#### Scenario: A birthday since the card was issued

- **WHEN** a card was issued for „Erwachsene: 1, Kinder: 2" and a child turns 13 today
- **THEN** below the card stands „Der Haushalt hat sich seit dieser Karte geändert — heute
  Erwachsene: 2, Kinder: 1." with a link to „Karten neu ausstellen"

#### Scenario: The day before that birthday

- **WHEN** the same card is opened the day before the child's 13th birthday
- **THEN** nothing stands below the card

#### Scenario: A member added since the card was issued

- **WHEN** staff add a baby to a household after its card was issued
- **THEN** the card view says the household has changed, naming one child more

#### Scenario: A blocked household

- **WHEN** a blocked household's card no longer matches it
- **THEN** nothing stands below the card

#### Scenario: After the replacement

- **WHEN** staff reissue that household's card from „Karten neu ausstellen" and open the card view
- **THEN** it shows the new card with today's counts, and nothing stands below it
