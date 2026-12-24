# household-composition Specification

## Purpose

Who lives in a household, and how many of them are grown-ups and how many children. The counts drive
the price and the egg allowance (`pricing-and-allowances`) and are printed on the card
(`customer-cards`). They are always worked out from the members' birthdates and never stored or
typed in. Where a household's members are entered and edited is `customer-registration` and
`customer-record`.

## Requirements

### Requirement: A household lists its members, the customer included

A household SHALL be a list of members, each with a first name, a last name and a birthdate. The
registered customer SHALL be one of them, so the smallest household has exactly one member. A
household with no member, a member without a first or last name, a birthdate after today, or a list
that leaves out the customer SHALL be refused, and nothing SHALL be saved.

Source: US-01, US-16, ADR-007

#### Scenario: An empty household

- **WHEN** a household is saved with no member
- **THEN** it is refused with „Der Haushalt ist leer. Bitte mindestens die aufgenommene Person
  eintragen."

#### Scenario: The customer left out

- **WHEN** a household for Erika Muster is saved without a row for her
- **THEN** it is refused with „Erika Muster fehlt in der Haushaltsliste. Bitte eine Zeile ergänzen."

#### Scenario: A birthdate in the future

- **WHEN** a member's birthdate is tomorrow
- **THEN** the household is refused with „Ein Geburtsdatum liegt in der Zukunft."

### Requirement: A member is a grown-up from the 13th birthday

A member SHALL count as a grown-up from their 13th birthday and as a child until the day before. The
day SHALL turn at midnight in Germany. A member born on 29 February SHALL turn 13 on 1 March in a
year without one.

Source: US-13, US-01

#### Scenario: The day before the 13th birthday

- **WHEN** a member born on 15.05.2014 is counted on 14.05.2027
- **THEN** they count as a child

#### Scenario: The 13th birthday

- **WHEN** the same member is counted on 15.05.2027
- **THEN** they count as a grown-up

#### Scenario: The day after the 13th birthday

- **WHEN** the same member is counted on 16.05.2027
- **THEN** they count as a grown-up

#### Scenario: Just after midnight in Germany

- **WHEN** the same member is counted at 00:30 German time on 15.05.2027
- **THEN** they count as a grown-up

#### Scenario: Born on 29 February

- **WHEN** a member born on 29.02.2016 is counted on 28.02.2029 and on 01.03.2029
- **THEN** they count as a child on 28.02.2029 and as a grown-up on 01.03.2029

### Requirement: The counts are worked out, never typed or stored

The number of grown-ups and of children SHALL be worked out from the members' birthdates and today's
date wherever it is shown or used. It SHALL never be stored, and no screen SHALL offer a field to
type or override it. A birthday SHALL change the counts, and with them the price, with no staff
action and nothing written.

Source: US-13, US-01, ADR-007

#### Scenario: A birthday needs no action

- **WHEN** a member of a saved household turns 13 and nobody edits the household
- **THEN** from that day on every screen counts them as a grown-up

### Requirement: The counts follow the form as staff type

While a household is being entered on the registration form, or edited in the customer record,
„Erwachsene (ab 13 Jahren)" and „Kinder (unter 13 Jahren)" SHALL show the counts of the rows as
they stand, before anything is saved. Where the rows give no counts, for example while a birthdate
is unreadable, they SHALL show „—".

Source: US-01, US-16

#### Scenario: A row added

- **WHEN** staff add a member born eight years ago to a household of one grown-up
- **THEN** „Kinder (unter 13 Jahren)" shows 1 before the household is saved

### Requirement: Each member's age is shown beside their birthdate

The household table on the registration form and in the customer record SHALL show an „Alter"
column beside „Geburtsdatum", with the age in completed years („1 Jahr", „8 Jahre"). An age SHALL
follow the 13th-birthday rule's day and 29 February convention. A birthdate that cannot be read, or
lies after today, SHALL show „—" and SHALL never break the screen.

Source: US-43, US-16

#### Scenario: Age updates as the birthdate is typed

- **WHEN** staff type a member's birthdate on the registration form
- **THEN** the row's „Alter" shows the age as soon as the date can be read

#### Scenario: A future birthdate

- **WHEN** a row's birthdate lies after today
- **THEN** its „Alter" shows „—"

### Requirement: No history of past compositions

Editing a household SHALL replace its members as a whole, and the members it had before SHALL NOT be
kept. What a household was SHALL survive only where it was printed or served: in the counts on its
card (`customer-cards`) and on the receipt of every ended distribution session it was served at
(`distribution-sessions`).

Source: US-16, ADR-021

#### Scenario: A member moves out

- **WHEN** staff remove a member from a household and save
- **THEN** the household lists the remaining members only, and no screen shows the earlier list
