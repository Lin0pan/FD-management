# ADR-025 — A free distribution session charges nothing and only the session says it is free

- **Status:** Accepted
- **Date:** 2026-12-21
- **Deciders:** the maintainer, with DF on what a free afternoon is (their request „Kostenlose
  Ausgabe", refined 21.12.2026, decisions 1–3)

## Context

Now and then DF hold an afternoon at which no money is taken. Every hand-out stores the price the
settings set (`priceCents`) and what was handed over (`paidCents`), and the balance is
`Σ (paidCents − priceCents)`, derived at every read
([ADR-015](015-derive-the-customer-balance-from-the-hand-out-history-never-store-it.md)). With no way
to say „free", such an afternoon either leaves every household with a debt it never incurred or has
staff typing the price in as money that was never handed over.

DF settled that „free" belongs to the whole session, chosen at the start and never changed, and that
the balance — an old debt included — is left exactly where it was (decisions 1–3). What remained
open was what a hand-out at such a session stores, because the balance and the replay of a
household's history (`replayPayments`) both read the stored amounts.

## Considered options

- **Price 0 and paid 0 on each hand-out; `free` on the session only** — chosen. The balance needs no
  special case: each free hand-out adds `0 − 0`.
- **The regular price, with paid = price** — rejected. It fakes income: the afternoon would be
  summed up as money taken, and every report of what DF received would be wrong by the value of the
  food.
- **The regular price, plus a waiver flag on each hand-out** — rejected. The waiver would repeat on
  240 rows what the session already says once, a second source of truth
  ([ADR-007](007-derive-anything-computable-rather-than-storing-it.md)), and every reader of
  `priceCents` would have to remember to consult it.
- **„Free" per household** — refused by DF (decision 2, PRD non-goals): a session is entirely free
  or entirely ordinary, and no partial discount exists.

## Decision

At a session started free, every hand-out stores `priceCents = 0` and `paidCents = 0`, and a non-zero
payment is refused (`PaymentInFreeSession`). Whether a session is free is stored once, as
`DistributionSession.free`, fixed at the start and kept through a reopening; a hand-out reads it off
its own session and carries no column of its own.

## Consequences

- **The balance is untouched for free.** `balanceOf` is unchanged, and a household in debt still owes
  the same after a free hand-out.
- **`replayPayments` must know the flag.** A stored price of 0 against an old debt reads as „asked
  the debt, paid nothing, short" (`amountToPay(0, −300)` is 3,00 €). The replay therefore asks 0 of a
  hand-out from a free session, so its standing is `EXACT`; every read of a hand-out joins the
  session to supply `free`.
- **The regular price of a free afternoon is not stored.** It is derivable from the session's date and
  the settings history (ADR-005), should anyone ever ask; no report of it exists (PRD non-goal).
- **A wrong choice is not corrected in place.** There is no method to change `free`; a session started
  wrongly is discarded and started again while nobody has been served. Once a household is served,
  the choice stands.
- Revisit if DF ever want a partial discount or a per-household waiver: that is a price, not a
  property of the session, and would need its own record.

## More information

- [ADR-015 — derive the customer balance from the hand-out history](015-derive-the-customer-balance-from-the-hand-out-history-never-store-it.md)
- [ADR-020 — the distribution session is what a hand-out belongs to](020-the-distribution-session-not-the-calendar-is-what-a-hand-out-belongs-to.md)
- [Chapter 8 — money](../08-crosscutting-concepts.md#money)
- `tasks/prd-us-47-free-distribution-session.md`
- `src/domain/distribution/{session,balance}.ts`,
  `src/application/distribution/{record-attendance,correct-attendance}.ts`
