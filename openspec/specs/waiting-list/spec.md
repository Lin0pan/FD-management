# waiting-list Specification

## Purpose

„Warteliste" (`/warteliste`): applicants who would qualify but find the register full, kept strictly
first come, first served, and offered the next free customer number. It owns adding and removing
applicants, the order, the signals that a number has come free, and registering the applicant who
waited longest. The registration itself follows `customer-registration` and
`customer-numbers-and-groups`.

## Requirements

### Requirement: Joining the waiting list

„Auf die Warteliste setzen" SHALL take the applicant's names, birthdate, address and needs
certificate, and an optional „Erreichbarkeit (optional)". „PLZ" and „Ort" SHALL open on 33129
Delbrück. It SHALL NOT take a household or a number. The certificate bar SHALL be registration's: an
expired one SHALL be refused. Joining SHALL write an audit entry.

Source: US-12, US-44, ADR-006

#### Scenario: An applicant joins

- **WHEN** staff add Erika Muster with a valid certificate
- **THEN** „Erika Muster steht jetzt auf der Warteliste." is shown, and she is listed with today as
  „Angemeldet am"

#### Scenario: An expired certificate

- **WHEN** staff add an applicant whose certificate ended on 30.09.2026, the day before today
- **THEN** nothing is saved and „Der Bedarfsnachweis ist am 30.09.2026 abgelaufen. Für die
  Warteliste ist ein gültiger Nachweis nötig." is shown

### Requirement: Strictly first come, first served

„Wer wartet" SHALL list the applicants in the order they joined, with no priority, override or size
limit. Applicants who joined at the same moment SHALL keep one fixed order between them. Each row
SHALL show „Platz", „Angemeldet am", „Wartet" („seit heute", „1 Tag", „<n> Tage") and
„Erreichbarkeit". An empty list SHALL read „Niemand auf der Warteliste.".

Source: US-12

#### Scenario: Waiting since yesterday

- **WHEN** an applicant joined yesterday afternoon
- **THEN** „Wartet" reads „1 Tag" this morning

#### Scenario: An expired certificate keeps its place

- **WHEN** the certificate of the applicant at the top has expired while waiting
- **THEN** they stay at the top, marked „Nachweis abgelaufen"

### Requirement: Leaving the waiting list

„Von der Warteliste nehmen" SHALL first show „<Name> wird von der Warteliste genommen." and require a
„Grund", refusing a blank one with „Bitte einen Grund angeben.". It SHALL then show „Von der
Warteliste genommen.". The entry SHALL be kept, not deleted, and its removal SHALL write an audit
entry carrying the reason.

Source: US-12, ADR-010, ADR-006

#### Scenario: Withdrawn

- **WHEN** staff remove an applicant with the reason „zurückgezogen"
- **THEN** the applicant is no longer listed, and the audit entry names „zurückgezogen"

### Requirement: A free number is signalled where the decision is made

When a customer number is free and someone waits, „Warteliste" and „Neuen Kunden aufnehmen" SHALL
show „Ein Platz ist frei" with „Kundennummer <n> ist frei. Am längsten wartet <Name>.". The number is
the one registration would propose. „Jetzt registrieren" SHALL lead to that applicant's registration.
The Kunden-verwalten hub SHALL NOT show the banner.

Source: US-12, US-18

#### Scenario: A number comes free

- **WHEN** a household is archived while two applicants wait
- **THEN** „Warteliste" names the number now free and the applicant who joined first

### Requirement: The hub's waiting-list badge

On „Kunden verwalten", the link „Warteliste" SHALL carry a badge with the number waiting: „niemand
wartet", „1 Wartende:r" or „<n> Wartende". When a number is also free, it SHALL add „· Platz frei"
and wear an accent, so the words and the colour say it together. The badge SHALL name no applicant
and no number.

Source: US-18

#### Scenario: Nobody waiting

- **WHEN** the waiting list is empty
- **THEN** the badge reads „niemand wartet"

#### Scenario: Waiting with a number free

- **WHEN** three applicants wait and a number is free
- **THEN** the badge reads „3 Wartende · Platz frei"

### Requirement: Registering from the waiting list

„Von der Warteliste aufnehmen" SHALL fill the registration form with the applicant's names,
birthdate, address and certificate, the contact note as the note, and a household of the applicant
alone. It SHALL state „<Name> steht am längsten auf der Warteliste und erhält die Kundennummer <n>.".
Registering SHALL follow every rule of a walk-in registration. The entry SHALL then leave the list,
kept, with an audit entry naming the number.

Source: US-12, US-24, US-25

#### Scenario: Registered off the list

- **WHEN** staff register the applicant who waited longest
- **THEN** a new household holds the number, and the applicant is no longer on the waiting list

#### Scenario: No number free any more

- **WHEN** the free number was taken before staff opened the registration
- **THEN** „Zurzeit ist keine Kundennummer frei." is shown

### Requirement: An expired certificate is flagged before registering

When the applicant's certificate expired while they waited, the registration SHALL first show „Der
Bedarfsnachweis ist abgelaufen" with „Gültig bis <Datum>. Für die Aufnahme wird ein aktueller
Nachweis benötigt.". Only „Verstanden, jetzt aufnehmen" SHALL open the form.

Source: US-12

#### Scenario: Expired while waiting

- **WHEN** staff open the registration of an applicant whose certificate ended last month
- **THEN** the notice is shown before the form, with „Verstanden, jetzt aufnehmen"
