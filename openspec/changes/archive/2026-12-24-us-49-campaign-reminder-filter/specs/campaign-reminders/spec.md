## MODIFIED Requirements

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
