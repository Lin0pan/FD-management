# PRDs — FD-Management MVP

> **Frozen as of US-48 (2026-12-23), [ADR-027](../docs/architecture/adr/027-specify-with-openspec-not-prds-and-a-ralph-loop.md).**
> How the system behaves now is [`openspec/specs/`](../openspec/specs/) (baseline pending — until
> it lands, these PRDs and the code); new work is an OpenSpec change in
> [`openspec/changes/`](../openspec/changes/), numbered on from US-49. These PRDs are the
> record of what was asked for, story by story — cite them, do not edit them.

One PRD per user story from [`docs/archiv/user_stories_mvp.md`](../docs/archiv/user_stories_mvp.md). The `docs/`
folder is the source of truth for _what DF needs_ and is never edited by this folder; these documents
are the implementation-facing translation of it.

## Conventions shared by every PRD

Now the root [`CLAUDE.md`](../CLAUDE.md) — the engineering standard and the definition of done — and,
for the shape of a change, [`openspec/config.yaml`](../openspec/config.yaml).

## Seed values

The concrete policy numbers are **open question 1** in `docs/archiv/domain_analysis.md`. To unblock
implementation and tests, the PRDs assume the following seeds. They are configuration rows
(US-14), so replacing them is a data edit, not a code change. **Every row but the last is
provisional and must be confirmed with DF before go-live.** The egg allowance is the exception: DF
stated that staircase as the rule they hand out by today (US-28), so it is seeded as their real one
rather than as a placeholder — which changes nothing about how it is stored, only what a reader
should assume when they see it.

| Value              | Seed                                                     | Status        |
| ------------------ | -------------------------------------------------------- | ------------- |
| Customer quota `N` | 240                                                      | Provisional   |
| Price per grown-up | 200 cents                                                | Provisional   |
| Price per child    | 100 cents                                                | Provisional   |
| Maximalpreis       | 500 cents                                                | Provisional   |
| Egg allowance      | from 3 people 6 eggs, from 5 people 12, from 8 people 18 | **Confirmed** |

The price is charged **per head** up to the **Maximalpreis**: what a household owes is
`min(grown-ups × price per grown-up + children × price per child, Maximalpreis)`, derived wherever
it is shown and never stored. The Maximalpreis is optional — where none is configured the per-head
sum stands. There is no other derived _amount_ for it to cap: the portion allowance US-07 once
derived was withdrawn in US-27, because DF hand out food by judgement rather than by count. The egg
allowance US-28 added is derived beside the price rather than inside it — the eggs are free, counted
per head of any age, and touch neither the sum nor the cap.

What a household **hands over** on the day is that price offset by their balance: `max(0, price −
balance)`, where the balance is `Σ (paid − price)` over their own hand-outs (US-29), derived from the
history and never stored. So an old debt raises what is asked for and a credit lowers it, down to
0,00 € — and the amount asked for is **not** capped, the Maximalpreis capping what a week of food
costs rather than what a household is asked to pay off.

## Index

| PRD                                                                            | Story | Tier | Depends on          |
| ------------------------------------------------------------------------------ | ----- | ---- | ------------------- |
| [prd-us-14-configure-business-rules.md](prd-us-14-configure-business-rules.md) | US-14 | 2    | —                   |
| [prd-us-01-register-customer.md](prd-us-01-register-customer.md)               | US-01 | 1    | US-14               |
| [prd-us-02-issue-customer-card.md](prd-us-02-issue-customer-card.md)           | US-02 | 1    | US-01               |
| [prd-us-03-week-colour.md](prd-us-03-week-colour.md)                           | US-03 | 1    | US-14               |
| [prd-us-04-lookup-customer.md](prd-us-04-lookup-customer.md)                   | US-04 | 1    | US-01…03, US-06…08  |
| [prd-us-05-record-attendance.md](prd-us-05-record-attendance.md)               | US-05 | 1    | US-04, US-07        |
| [prd-us-06-certificate-reminder.md](prd-us-06-certificate-reminder.md)         | US-06 | 1    | US-04, US-14        |
| [prd-us-07-portions-and-price.md](prd-us-07-portions-and-price.md)             | US-07 | 1    | US-14               |
| [prd-us-08-block-unblock-customer.md](prd-us-08-block-unblock-customer.md)     | US-08 | 2    | US-01               |
| [prd-us-09-reissue-card-after-loss.md](prd-us-09-reissue-card-after-loss.md)   | US-09 | 2    | US-02               |
| [prd-us-10-archive-customer.md](prd-us-10-archive-customer.md)                 | US-10 | 2    | US-05, US-06        |
| [prd-us-11-reuse-archived-record.md](prd-us-11-reuse-archived-record.md)       | US-11 | 2    | US-01, US-10        |
| [prd-us-12-waiting-list.md](prd-us-12-waiting-list.md)                         | US-12 | 2    | US-01, US-10, US-14 |
| [prd-us-13-age-13-reclassification.md](prd-us-13-age-13-reclassification.md)   | US-13 | 2    | US-02, US-07, US-09 |
| [prd-us-15-customer-list.md](prd-us-15-customer-list.md)                       | US-15 | 3    | US-01, US-08        |
| [prd-us-16-maintain-customer-record.md](prd-us-16-maintain-customer-record.md) | US-16 | 3    | US-06, US-13, US-15 |

**Recommended build order** (dependency chain, not tier order):
US-14 → US-01 → US-02 → US-03 → US-07 → US-04 → US-05 → US-06 → US-08 → US-09 → US-10 → US-13 →
US-11 → US-12 → US-15 → US-16.

## Beyond the MVP — and the one chain in it

The index stops at US-16 **by design**: it is the MVP. Everything numbered above it is an extension,
written one at a time against a system that already runs, and almost all of them stand alone.

**US-34 → US-35 → US-36 → US-37 do not.** They are one chain and only make sense in that order:

1. **US-34** makes a distribution something the software knows — started and ended by hand, and the
   thing a hand-out belongs to instead of a calendar day
   ([ADR-020](../docs/architecture/adr/020-the-distribution-session-not-the-calendar-is-what-a-hand-out-belongs-to.md)).
2. **US-35** captures each household it served **as it stood**, at the instant the session is ended
   ([ADR-021](../docs/architecture/adr/021-capture-the-household-s-state-when-a-distribution-session-is-ended.md)).
3. **US-36** takes the calendar away — the week colour, its anchor and the distribution weekday —
   now that a session carries the groups it serves.
4. **US-37** is the first thing that reads any of it back: the list of afternoons held, and one
   afternoon with the households that collected at it.

**US-35 is the one that must not be skipped or deferred.** What it captures cannot be reconstructed
afterwards — editing a household overwrites its names and replaces its member rows — so every
afternoon ended while it is missing can only ever show today's record, and US-37's detail view says
so on the screen rather than pretending otherwise. Building US-37 without it produces two screens
that work and a promise they cannot keep.
