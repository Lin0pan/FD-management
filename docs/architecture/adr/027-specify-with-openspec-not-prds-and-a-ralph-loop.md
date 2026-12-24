# ADR-027 — Specify with OpenSpec, not PRDs and a Ralph loop

- **Status:** Accepted
- **Date:** 2026-12-23
- **Deciders:** the maintainer

## Context

Until US-48 every unit of work was a PRD in `tasks/`, implemented by the Ralph loop in
`scripts/ralph/` — a fresh agent context per sub-story, one PRD batch per branch and PR. Two things
had stopped being true about that.

The PRDs are **change** documents, and they overrule one another: US-22 dropped the week colour,
US-27 the portion allowance, US-31 moved the group onto the customer number, US-36 moved hand-outs
onto the session. Nothing states how the system behaves **now** — a reader has to replay 48 PRDs in
order and check the code against them. That is two sources of truth, the fault the system exists to
remove, and it works directly against quality goal 1, legibility over five-plus years
([chapter 1](../01-introduction-and-goals.md#quality-goals)).

And the loop's fresh context per sub-story costs a full re-read of `CLAUDE.md`, the PRD, the progress
log and the code on every iteration. Current agents hold a whole story in one context, so the cost no
longer buys anything.

## Considered options

- **OpenSpec, with its built-in schema shaped by project rules, and no loop** — chosen.
- **Keep the PRDs and the loop** — rejected: leaves the missing statement of current behaviour
  missing, and keeps paying the per-iteration overhead.
- **Keep the PRDs, drop the loop, and maintain a hand-written behaviour document beside them** —
  rejected: nothing would tie the document to the change that alters it, so it would drift exactly
  the way the PRDs did. OpenSpec's archive step is that tie.
- **OpenSpec with a forked schema mirroring the PRD sections** — rejected for now: a fork has to be
  maintained against a tool that releases weekly. What made the PRDs good is kept as per-artifact
  rules in `openspec/config.yaml`; revisited if a section keeps getting lost.
- **An OpenSpec-driven loop (`spec-and-loop`)** — rejected: OpenCode only, GPL, early stage, and the
  loop is what is being dropped.

## Decision

What the software must do is specified with OpenSpec: `openspec/specs/` states current behaviour,
one spec per capability, and each new piece of work is an OpenSpec change `us-NN-<slug>`, proposed
and reviewed before code, implemented in one agent context with `/openspec-apply-change`, and
archived into the specs in the same PR as its code. The PRDs in `tasks/` are frozen as of US-48, and
the Ralph loop is no longer run.

## Consequences

- One place answers "how does it behave now", and every change to it arrives as a reviewable delta
  in the PR that implements it.
- The story number survives as the key shared by branch, change, commits, ADRs and code comments, so
  the existing `US-NN` citations keep their meaning and the frozen PRDs stay the history behind them.
- Specs hold behaviour only, each requirement with a `Source:` line citing the PRDs and ADRs it rests
  on; architecture stays in these chapters and rationale in the ADRs.
- `tasks/` is not moved or converted — the ADRs and `CLAUDE.md` link into it, and PRDs dressed up as
  archived OpenSpec changes would describe a history that never happened.
- **Harder:** a baseline spec has to be written from 48 PRDs, the ADRs and the code before the first
  change, or every change would be an `ADDED` requirement and `specs/` would look complete while
  describing only what was touched since. Writing it is also an audit: where the sources disagree it
  leaves a visible TODO marker.
- **Harder:** a new dependency that moves weekly. It is pinned, its generated skills are committed,
  and CI fails when they drift from the pinned version, so a bump is a deliberate PR with release
  notes read.
- **Harder:** acceptance criteria are written as observable behaviour; the implementation detail the
  PRDs mixed into them moves to the design and the task list.
- **Follow-up:** the quality gates around apply-change (an automated two-axis review, possibly
  `verify-change`) are built after the first change; `scripts/ralph/` and the `ralph-skills` plugin
  are removed once that change has been delivered.

> **Note (2026-12-24).** The follow-up came true. US-49 (#188) was the first change delivered
> through OpenSpec; the two-axis review now runs automatically once apply completes, as a lifecycle
> action in `openspec/config.yaml` (#189), and `verify-change` stays off because that review covers
> it. `scripts/ralph/` is deleted — git history keeps it, and the frozen PRDs still cite its paths
> — and the `ralph-skills` plugin is removed from the developer's user config. The decision stands
> unamended.

## More information

- Supersedes the smaller decision of 2026-07-22, "Ralph runs one PRD batch per branch and PR", in
  [chapter 9](../09-architectural-decisions.md).
- [`openspec/config.yaml`](../../../openspec/config.yaml) — the per-artifact rules and apply gates;
  [`CONTRIBUTING.md`](../../../CONTRIBUTING.md) — the workflow, telemetry and the bump rule.
- OpenSpec: <https://github.com/Fission-AI/OpenSpec>, docs <https://openspec.dev/docs>.
