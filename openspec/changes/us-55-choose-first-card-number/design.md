# Design

## Context

See proposal.md for the motivation. The store already allows this: a card row carries its own index,
`@@unique([customerNumber, index])` refuses a number printed before, and every later index is
`nextCardIndex(highest on the slot)`, or `nextCardIndexOnMove` on a move. A run starting at `k4` needs
nothing from either. Only `registerCustomer` insists on the next index, and only the form is missing
the control.

Both registration screens share `RegistrationForm`, `registration-input.ts` and `freshPoolAfterRefusal`;
the promotion calls `registerCustomer` through `registerFromWaitingList`.

## Goals / Non-Goals

**Goals:**

- One domain rule for which index can be chosen, asked by the use case on save.
- An untouched form registers exactly as it does today.

**Non-Goals:**

- No change to `issueCard`, `changeCustomerNumber`, the counter verdict or any port.

## Decisions

### D1 — Chosen at registration, never edited

**Chosen:** the index is an input of `registerCustomer` alone. **Beat:** an edit on the record — a
card number names one physical card for good (US-25), and a correction exists already: reissue until
the index matches, or issue a new card.

### D2 — From the next index up to 99

**Chosen:** `choosableCardIndexes(highestIssuedOnSlot)` in `cardNumber.ts` answers `lowest` and
`highest`, and `assertChoosableCardIndex` refuses anything else with a new typed error,
`CardIndexNotChoosable`, carrying the customer number, the index and both limits. `lowest` is
`nextCardIndex`; `highest` is 99, or `lowest` where a run has already passed 99, so that an old number
never becomes impossible to register on. **Beat:** allowing any unissued index — a gap below the
highest belongs to a card that may exist on paper, and a lower index would be outranked by the
slot's own history. **Beat:** no upper limit — 99 catches a slip such as 333, while DF's real cards
end at about `k5`.

The 99 is a constant, not a setting: it guards against typing and decides nothing DF would ever want
to tune, unlike a price or the quota.

### D3 — The index on screen is the index saved

**Chosen:** the form always posts `cardIndex`, touched or not, and the use case checks it against the
run it reads after the number is settled. If the run has moved on meanwhile, the save is refused, as
it is for the customer number (US-24). **Beat:** posting it only when touched — staff may already have
written the number they saw on a card. `RegisterCustomerInput.cardIndex` stays optional, for callers
without a screen (the demo seed): absent means the next index.

### D4 — The proposal carries the next index per free number

**Chosen:** `RegistrationProposal.freeNumbers` becomes `freeSlots`, each `{ number, nextCardIndex }`,
from one reading through the existing `highestIndexByNumber()`. `RegisterCustomerState` carries the
same shape after a refusal. Revised with D6: the slot carries `cardIndexes`, the range of D2, so the
99 stays the domain's to know. **Beat:** a second list beside `freeNumbers` — two lists that could come
from two moments. **Beat:** asking the server on each change of number — a round trip for something
one query answers. `proposeRegistration` thereby needs `cards`, which both `deps.ts` already provide.

### D5 — The typed index belongs to a number

**Chosen:** the form keeps `{ number, text }` and uses it only while `number` is the chosen customer
number; otherwise it shows the suggestion. That one derivation covers another number, another group
and a number lost to a race. **Beat:** resetting it in each handler — the lost race has no handler. The
field is controlled, so a refusal keeps what was typed (`ui_styling_guide.md` §7).

Revised during apply: both. The handlers clear it too, since the derivation alone would bring a typed 4
back when staff go from 33 to 35 and return to 33. With the drop-down (D6) the pick is a `CardNumber`, and
one that a re-read list no longer holds gives way to the suggestion too.

### D6 — A text input behind a fixed prefix

**Chosen:** below „Kundennummer", labelled „Kartennummer" (new key `customers.fields.cardIndex`): the
prefix `33k` as text, then a narrow `Input` with `inputMode="numeric"`, at the height of the select
above (§3). The prefix is tied to the input by `aria-describedby`, so a screen reader hears which
card is meant (§9). No hint under it: the prefix and the suggestion already say what it is (§8). On a
full register it is disabled and empty, like the select. **Beat:** a drop-down — up to 99 entries for a
value read off a card. **Beat:** a box for the whole `33k4` — it could contradict the number chosen
above it.

Revised after the user saw the finished screen, on the
[mock-up](https://claude.ai/artifact/9zv6TmPyUnEm7sRP3yTaqQ), artboard A: a drop-down after all,
beside „Kundennummer" and of the same size, each entry the whole card number (`33k4`), opening on the
suggestion; „Noch frei" stands beneath both. It reads as the card does and leaves nothing to mistype,
and DF's cards end at about `k5`, so the entry wanted is near the top. The form posts the index alone,
so the two still cannot contradict each other. **Beat:** the typed index on the same line — it kept
every refusal of D7.

### D7 — Refusals

- Empty: „Pflichtfeld." from the schema. Revised during apply: without the browser's `required`,
  which no other field of this form uses.
- Revised with D6: the drop-down cannot post an empty or unreadable index, so the schema refuses both
  as „Pflichtfeld." and the sentence below is gone.
- Not digits: the schema, „Bitte nur die Zahl nach dem k eingeben.".
- Outside the limits: the domain, `CardIndexNotChoosable`, tier `refusal`, marking the field:
  „Kartennummer 33k100 ist nicht möglich. Möglich ist 33k1 bis 33k99.", or „Möglich ist nur
  33k104." as its second sentence where both limits are the same.

`freshPoolAfterRefusal` re-reads the slots for `CardIndexNotChoosable` as well, or the form would go on
suggesting an index that cannot be saved. `CardNumberTaken`, the race between that check and the
insert, keeps its sentence and tier. Revised during apply (two-axis review): a refusal for any other
reason hands the re-read slots on, or the stale suggestion would return with it.

### D8 — The audit entry states a chosen card number

**Chosen:** `customer.registered` gets `why: "cardNumber=33k4"` when the saved index is not the next
one, a machine-written value as `AuditEntry.why` documents and the number change already uses. Otherwise `why`
stays empty. **Beat:** always stating it — the usual case says nothing a reader could not derive.
**Beat:** an entry of its own — it is one act.

### D9 — No counter warning for a card above the recorded one

**Chosen:** `evaluateAtCounter` stays as it is and clears `33k4` where `33k3` is recorded. Staff
compare the paper card with the card shown, and reissue until they match. **Beat:** a notice in that
case — it would serve only a rare typing mistake, and add a message where the queue waits. The
handout names the comparison.

### D10 — „Karte ist bereits gedruckt" keeps its default

**Chosen:** unticked, whatever the index. **Beat:** ticking it when the index is raised — a household
with an existing `k1` looks exactly like a new one, so the default would be right only sometimes.

## Architecture record

No ADR: the choice can be taken away again without touching a stored row. Chapter 9's list of smaller
decisions gains a row. Chapter 12's „Card number" says the index „counts every card ever issued on the
slot", which stops being true: it outranks them. Chapter 6, scenario 2, shows the card „at the next
index" and gains the choice. Chapter 8's audit section stays true: no new audited state change.

## Risks / Trade-offs

- [An index typed too low is not noticed, and a later reissue repeats a number that exists on paper] →
  the comparison at the household's first visit, stated in the handout; the difference is a few
  reissues at most. Each counts under „davon nach Verlust".
- [An index typed too high makes the real card „Karte ungültig"] → accepted: that household gets a new
  card. Archiving and registering again does not help, since the number's run stays.
- [A long list, up to 99 entries] → it opens on the suggestion, and „Kundennummer" is longer still.
- [`/kunden` and `/warteliste` read the proposal too and now run one more aggregate query] → one
  grouped query over a few hundred rows.
