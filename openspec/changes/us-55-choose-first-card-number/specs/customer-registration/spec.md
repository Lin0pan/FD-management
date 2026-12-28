# Spec Delta

## MODIFIED Requirements

### Requirement: Registering a household

„Aufnehmen" SHALL register the household as active, with no certificate reminders yet, on the
number chosen, and with its first card issued in the same act. It SHALL then open the new record
with „Kunde aufgenommen.". Registering SHALL write an audit entry naming what was decided: the
number, the group, the status and the card. Where staff chose another card number than suggested, the
entry SHALL state it.

Source: US-01, US-24, US-25, US-55, ADR-006

#### Scenario: A walk-in registered

- **WHEN** staff fill in the form for a household of two and press „Aufnehmen"
- **THEN** the household's record opens with „Kunde aufgenommen.", showing status „aktiv", the
  number chosen and the household's card

#### Scenario: A card number chosen by staff

- **WHEN** staff register a household on 33 with `33k4` where `33k1` was suggested
- **THEN** the registration's audit entry states `33k4`

#### Scenario: The suggested card number kept

- **WHEN** staff register a household with the suggested card number
- **THEN** the audit entry names the card as decided and states no card number
