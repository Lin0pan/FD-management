# pricing-and-allowances Specification

## Purpose

What a household pays and receives: the price of one hand-out from the counts and the settings, the
egg allowance, the balance its hand-outs add up to, and the amount it is asked to hand over. Every
figure here is worked out, never stored, except the price and the payment a hand-out records. The
values come from `policy-settings`. Recording a payment is `counter-handout`.

## Requirements

### Requirement: The price is per head, up to the Maximalpreis

A hand-out's price SHALL be the number of grown-ups times „Preis je Erwachsenem" plus the number of
children times „Preis je Kind". Where a Maximalpreis is set, it SHALL be the lower of that sum and
the Maximalpreis. The counts SHALL be the household's counts of today.

Source: US-07, US-26, US-27

#### Scenario: Below the Maximalpreis

- **WHEN** the prices per head are 2,00 € and 1,00 €, the Maximalpreis is 5,00 €, and a household
  has one grown-up and one child
- **THEN** its price is 3,00 €

#### Scenario: Capped

- **WHEN** a household under the same settings has two grown-ups and three children
- **THEN** its price is 5,00 €, not 7,00 €

#### Scenario: No Maximalpreis

- **WHEN** no Maximalpreis is set and the same household is priced
- **THEN** its price is 7,00 €

### Requirement: One price, worked out wherever it is shown

The price SHALL be worked out from the settings in force at that moment, the same way wherever it is
shown: at the counter, in the customer list, in the record and in the household editor while staff
type. No screen SHALL compute a price of its own.

Source: US-07, US-26, US-50, ADR-007

#### Scenario: A settings change reaches every screen

- **WHEN** DF raise the price per child
- **THEN** the counter, the customer list and the record all show the new price on their next load

### Requirement: A hand-out keeps the price it was charged

A hand-out SHALL store the price that applied when it was recorded and the amount handed over. A
later change to the settings, or to the household, SHALL NOT change what a past hand-out says it
cost.

Source: US-05, US-26, ADR-005

#### Scenario: Prices raised later

- **WHEN** a household paid a price of 3,00 € last month and the prices are raised since
- **THEN** its record still shows 3,00 € for that hand-out

### Requirement: There is no portion allowance

The software SHALL NOT work out, store, show or configure a portion allowance. Food is handed out by
judgement. The counter, the record, the household editor and the customer list SHALL state the
counts and the price, and no portion figure; the card view SHALL state the counts and no figure
besides.

Source: US-27, US-50

#### Scenario: No portions anywhere

- **WHEN** staff look a household up at the counter
- **THEN** no portion allowance is shown

### Requirement: The egg allowance

A household SHALL receive the eggs of the highest step of the egg rule it reaches, counting every
member of any age, and 0 when it reaches none. The eggs SHALL be free: they SHALL NOT change the
price or meet the Maximalpreis, and SHALL NOT be stored on a hand-out. A 13th birthday SHALL NOT
change them.

Source: US-28, ADR-014

#### Scenario: Between two steps

- **WHEN** the rule is „ab 3 Personen: 6 Eier", „ab 5 Personen: 12 Eier", „ab 8 Personen: 18 Eier"
  and a household has 4 members
- **THEN** it receives 6 eggs

#### Scenario: Below the first step

- **WHEN** a household under the same rule has 2 members
- **THEN** it receives 0 eggs

#### Scenario: A baby counts

- **WHEN** a household of four gains a baby
- **THEN** it receives 12 eggs

### Requirement: Where the eggs are shown

The egg count SHALL be shown as „Eier" at the counter, in the record and in the household editor
while staff type, and SHALL show 0 when the household receives none. The customer list and the card
view SHALL NOT show it.

Source: US-28

#### Scenario: In the household editor

- **WHEN** staff add a fifth member in the household editor
- **THEN** „Eier" shows the new count before the household is saved

### Requirement: The balance adds up the hand-outs

A household's balance SHALL be the sum, over all its hand-outs, of the amount handed over minus the
price. It SHALL be worked out at every read and never stored. Removing a hand-out SHALL therefore
put the balance back. An archived household SHALL keep its balance unchanged, and a household
registered from archived data SHALL start at zero.

Source: US-29, ADR-015

#### Scenario: Paid short

- **WHEN** a household's first hand-out cost 5,00 € and it handed over 2,00 €
- **THEN** its balance is −3,00 €

#### Scenario: A removed hand-out

- **WHEN** that hand-out is removed
- **THEN** the balance is back to „ausgeglichen"

### Requirement: The balance is signed and has no consequence

The balance SHALL be shown as „Saldo" at the counter and in the record: „+2,00 €" for a credit,
„−3,00 €" for a debt and „ausgeglichen" for zero. A debt SHALL have no automatic consequence: the
household is served normally, and no limit, floor or warning threshold SHALL exist.

Source: US-29

#### Scenario: A large debt

- **WHEN** a household owes 25,00 €
- **THEN** the counter shows „−25,00 €" and the household can be served as usual

### Requirement: The amount asked for

The amount a household is asked to hand over SHALL be its price minus its balance, and never less
than 0,00 €. A debt SHALL raise it, on top of a price already capped, so the amount asked MAY exceed
the Maximalpreis. A credit SHALL lower it. A credit SHALL never be paid out in cash; what is left
pays for later weeks.

Source: US-29, US-26

#### Scenario: Paying off a debt

- **WHEN** the price is 5,00 € and the balance is −3,00 €
- **THEN** 8,00 € is asked for

#### Scenario: A credit larger than the price

- **WHEN** the price is 2,00 € and the balance is +3,00 €
- **THEN** 0,00 € is asked for, and +1,00 € remains if nothing is handed over

### Requirement: A free session charges nothing

At a free distribution session („Kostenlose Ausgabe"), a hand-out SHALL be priced at 0,00 €, 0,00 €
SHALL be asked for and recorded, and the balance SHALL stay as it was, debt or credit alike.
Everything else about the household SHALL be worked out as in any session.

Source: US-47, ADR-025

#### Scenario: A debt at a free session

- **WHEN** a household with a balance of −3,00 € is served at a free session
- **THEN** 0,00 € is asked for, and its balance is still −3,00 € afterwards

### Requirement: The payment history in the record

„Bisherige Ausgaben" SHALL list each hand-out with „Datum", „Gefordert", „Gezahlt" and „Preis".
„Gefordert" is what was asked for that day, worked out from the hand-outs before it, and reads
„kostenlos" for a free one. Each payment SHALL be marked against what was asked, never the price:
„genau", or the difference signed. A household clearing a debt therefore reads „genau".

Source: US-29, US-47

#### Scenario: Clearing a debt reads as exact

- **WHEN** a household owing 3,00 € was asked 8,00 € against a price of 5,00 € and handed over 8,00 €
- **THEN** that row reads „Gefordert 8,00 €", „Gezahlt 8,00 €" and „genau"
