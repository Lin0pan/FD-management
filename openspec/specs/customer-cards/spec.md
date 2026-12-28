# customer-cards Specification

## Purpose

The customer card a household shows at the counter: its number, which card is valid, issuing and
reissuing it, the digital card DF copy onto paper, and the two lists that keep cards in step with
reality: „Karten neu ausstellen" for cards whose counts are out of date, and „Karten drucken" for
cards not yet on paper. The software prints no card. How the counter judges a presented card is
`counter-handout`.

## Requirements

### Requirement: A card number is the slot and an index

A card number SHALL be the customer number it was printed under, a `k` and an index, e.g. `50k3`,
written in lower case with no leading zeros. Typed, an upper-case `K` and surrounding spaces SHALL be
accepted. A leading zero SHALL NOT be accepted, so `050k3` names no card.

Source: US-02, US-04, US-25

#### Scenario: Typed with a capital K

- **WHEN** staff type `50K3` at the counter
- **THEN** it is read as the card `50k3`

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

### Requirement: Choosing the first card's index

Beside „Kundennummer", registration SHALL offer „Kartennummer": a list of the card numbers staff can
choose on the chosen customer number. It SHALL open on the next index of that number.
Choosing another number or group SHALL put it on the new number's next index. The first card SHALL
carry exactly the number shown.

Source: US-55

#### Scenario: Taking over an existing card

- **WHEN** staff choose 33, which never had a card, change „Kartennummer" from `33k1` to `33k4` and
  register the household
- **THEN** its valid card is `33k4`

#### Scenario: The suggestion follows the number

- **WHEN** staff have chosen `33k4` and then choose 35, which never had a card
- **THEN** „Kartennummer" reads `35k1`

#### Scenario: Registering from the waiting list

- **WHEN** staff open the registration of an applicant on the waiting list
- **THEN** „Kartennummer" is offered in the same way

#### Scenario: Another field is refused

- **WHEN** staff chose `33k4` and the registration is refused for a blank „Straße"
- **THEN** „Kartennummer" still reads `33k4`

### Requirement: Which index can be chosen

The list SHALL hold every index from the number's next one to 99. Where the next index is itself above
99, it SHALL hold only that one. An index no longer possible when staff save SHALL be refused with
nothing written, and „Kartennummer" marked.

Source: US-55, US-25

#### Scenario: Already issued

- **WHEN** `66k3` is the highest card issued under 66 and staff choose 66
- **THEN** „Kartennummer" offers `66k4` to `66k99`, and none below

#### Scenario: The upper limit

- **WHEN** staff register a household on 33 with 99
- **THEN** its card is `33k99`

#### Scenario: A run already past the limit

- **WHEN** `33k99` was issued to a household that has since been archived, and staff register another
  on 33 leaving „Kartennummer" as it is
- **THEN** its card is `33k100`

#### Scenario: Issued while the form was open

- **WHEN** the form suggests `33k1`, and before staff save it a household is registered on 33 and
  archived again
- **THEN** the registration is refused with „Kartennummer 33k1 ist nicht möglich. Möglich ist 33k2 bis
  33k99.", and „Kartennummer" then reads `33k2`

### Requirement: The index is chosen only at registration

After registration no screen SHALL offer to change a card's number or to choose the index of a later
card.

Source: US-55, US-25

#### Scenario: Replacing a lost card

- **WHEN** staff replace the lost card `33k4`
- **THEN** „Neue Karte: 33k5." is stated, with no field to change it

### Requirement: Exactly one valid card per household

A household's valid card SHALL be the one with the highest index under the number it holds, and
issuing a new card SHALL make every earlier one invalid at once. Validity SHALL never be a separate
mark. A card not yet printed SHALL be valid exactly like a printed one. A blocked household SHALL keep
its card.

Source: US-02, US-09, US-39

#### Scenario: A reissue invalidates the old card

- **WHEN** a household holding `50k3` is issued `50k4`
- **THEN** `50k4` is its valid card and `50k3` is out of date

### Requirement: A card keeps the number it was printed under

Every card SHALL keep, for good, the customer number it was printed under, and with it that number's
group. No card SHALL ever be re-labelled under a household's new number. The cards a household left
behind on a number SHALL keep that number's run going.

Source: US-30, US-31, ADR-016, ADR-017

#### Scenario: After a move

- **WHEN** a household holding `5k4` is moved to 23
- **THEN** its card history still lists `5k4`, and its new card is numbered under 23

### Requirement: Every card records when and why it was issued

Every card SHALL record the day it was issued and why: „Erstausstellung", „Verlust", „Geänderte
Haushaltszahlen" or „Kundennummer geändert". It SHALL also keep the grown-up and child counts it was
issued with. Those counts SHALL never be read as the household's counts and never be updated. Issuing
a card SHALL write an audit entry naming the reason.

Source: US-02, US-09, US-13, US-30, ADR-006, ADR-007

#### Scenario: The first card

- **WHEN** a household is registered
- **THEN** its card is recorded as issued today for „Erstausstellung", with the household's counts
  of today

### Requirement: Stating that a card is already printed

Every card SHALL be either printed, with the day it was printed, or not yet printed. Registration and
both reissues SHALL offer „Karte ist bereits gedruckt", unticked by default. Ticked, the card counts
as printed at the moment of issue, and the issue's audit entry SHALL say so. Unticked, it is not yet
printed. A card issued by a number change SHALL always start not yet printed, with no checkbox.

Source: US-39, ADR-022

#### Scenario: Registered without a printed card

- **WHEN** staff register a household and leave „Karte ist bereits gedruckt" unticked
- **THEN** its card is listed under „Karten drucken"

#### Scenario: Printed on the spot

- **WHEN** staff tick „Karte ist bereits gedruckt" on a reissue
- **THEN** the new card is printed as of now and is not listed under „Karten drucken"

### Requirement: Replacing a lost card

The record and the card view SHALL offer „Karte neu ausstellen (Verlust)" for a household that is
not archived. It SHALL first show „Karte <alt> wird ungültig. Neue Karte: <neu>.", and only „Neue
Karte jetzt ausstellen" SHALL issue it, after which „Neue Karte <neu> ist ausgestellt." is shown.
There SHALL be no limit on how often a card is replaced, and a blocked household SHALL get one too.

Source: US-09, US-08

#### Scenario: A lost card

- **WHEN** a household holding `50k3` reports it lost
- **THEN** the confirmation reads „Karte 50k3 wird ungültig. Neue Karte: 50k4."

#### Scenario: An archived household

- **WHEN** staff open an archived household's card view
- **THEN** no replacement is offered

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

### Requirement: The card view lists the replaced cards

Under „Ersetzte Kartennummern" the card view SHALL list every earlier card of the household with its
issue day, its printed day or „nicht gedruckt", and its reason.

Source: US-09, US-39

#### Scenario: No earlier card

- **WHEN** a household holds its first card
- **THEN** „Ersetzte Kartennummern" reads „Keine früheren Karten."

### Requirement: The card view counts the household's own cards

„Ausgestellte Karten" SHALL show „Karten insgesamt" and „davon nach Verlust". Both SHALL count the
cards that household was issued, never the run of its number, so a household's first card can be
`66k4` and the count still 1. A high count SHALL be stated and nothing more: no warning, no limit.

Source: US-09, US-25

#### Scenario: A household on a reused number

- **WHEN** a household registered on 66 holds `66k4` and nothing earlier
- **THEN** „Karten insgesamt" reads 1 and „davon nach Verlust" reads 0

### Requirement: Cards whose counts are out of date

„Karten neu ausstellen" SHALL list every active household whose valid card shows other counts than
the household has today, lowest number first. Blocked households are not listed. Each row SHALL show
„Auf der Karte gedruckt", „Haushalt heute", the next card number and why. The reason is „13.
Geburtstag" when a birthday is the whole explanation and „Haushalt geändert" otherwise.

Source: US-13, US-16, US-31

#### Scenario: A 13th birthday

- **WHEN** a child in a household of four turns 13 and nobody else joined or left
- **THEN** the household is listed with „13. Geburtstag"

#### Scenario: A member added

- **WHEN** staff add a baby to a household
- **THEN** the household is listed with „Haushalt geändert"

### Requirement: Reissuing from „Karten neu ausstellen"

„Karte neu ausstellen" on a row SHALL issue the next card, for „Geänderte Haushaltszahlen", with
today's counts, and with „Karte ist bereits gedruckt" offered. The household SHALL then leave the
list. An out-of-date card SHALL never be grounds to turn a household away. An empty list SHALL read
„Keine Karte neu auszustellen.".

Source: US-13, US-39

#### Scenario: Reissued

- **WHEN** staff reissue a listed household's card without ticking „Karte ist bereits gedruckt"
- **THEN** it leaves „Karten neu ausstellen" and appears under „Karten drucken"

### Requirement: The list of cards to print

„Karten drucken" SHALL list every active or blocked household whose valid card is not yet printed,
one row per household, longest waiting first. Each row SHALL show the card number, the name linked to
the card view, „Ausgestellt am" and the reason. A replaced or archived household's card SHALL leave
the list. An empty list SHALL read „Keine Karten zu drucken.".

Source: US-39

#### Scenario: A replaced card leaves

- **WHEN** a not-yet-printed card is replaced by a card printed on the spot
- **THEN** the household is not listed

#### Scenario: A blocked household stays

- **WHEN** a household with a not-yet-printed card is blocked
- **THEN** it is still listed, with its status word

### Requirement: Ticking a card off as printed

„Gedruckt" on a row SHALL record the card as printed today, with no confirmation, and the row SHALL
leave the list. Right after, the list SHALL show „Karte <Nr> (<Name>) als gedruckt abgehakt." with
„Rückgängig", which makes the card not yet printed again. No other screen SHALL offer this undo, and
leaving or reloading the page SHALL drop it. Both SHALL write an audit entry, with no reason asked.

Source: US-39, ADR-022

#### Scenario: Ticked and taken back

- **WHEN** staff press „Gedruckt" on `50k4` and then „Rückgängig"
- **THEN** the row is back under „Karten drucken", and the audit log holds both events

#### Scenario: A card replaced meanwhile

- **WHEN** staff press „Gedruckt" on a row whose card was replaced elsewhere
- **THEN** it is refused with „Diese Karte wurde inzwischen ersetzt. Bitte die Seite neu laden."

### Requirement: The card a number change prints

A move to another number SHALL issue a card in the same act, for „Kundennummer geändert", with
today's counts and not yet printed. Its index SHALL outrank both the new number's run and the card
the household carries, so the new card is always the household's highest. The skipped indexes stay
unused for good. Such a card SHALL NOT count as a loss.

Source: US-30, ADR-016

#### Scenario: Onto a fresh number

- **WHEN** a household carrying `5k4` is moved to 99, which never had a card
- **THEN** its new card is `99k5`

#### Scenario: Onto a number with a longer run

- **WHEN** a household carrying `5k4` is moved to 23, where `23k5` was the last card issued
- **THEN** its new card is `23k6`
