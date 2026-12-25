## MODIFIED Requirements

### Requirement: One price, worked out wherever it is shown

The price SHALL be worked out from the settings in force at that moment, the same way wherever it is
shown: at the counter, in the customer list, in the record and in the household editor while staff
type. No screen SHALL compute a price of its own.

Source: US-07, US-26, US-50, ADR-007

#### Scenario: A settings change reaches every screen

- **WHEN** DF raise the price per child
- **THEN** the counter, the customer list and the record all show the new price on their next load

### Requirement: There is no portion allowance

The software SHALL NOT work out, store, show or configure a portion allowance. Food is handed out by
judgement. The counter, the record, the household editor and the customer list SHALL state the
counts and the price, and no portion figure; the card view SHALL state the counts and no figure
besides.

Source: US-27, US-50

#### Scenario: No portions anywhere

- **WHEN** staff look a household up at the counter
- **THEN** no portion allowance is shown
