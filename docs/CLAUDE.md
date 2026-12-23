# `docs/` — traps no gate names

Architecture work is driven with the `arc42` skill and ADRs with `record-adr`. `arc42.py check`
sees structure and dead links, never staleness.

## Markdown

- **Prettier owns tables, not prose.** One widened cell re-flows the whole table, so run
  `npx prettier --write` on what you touched before reading the diff. It reflows no paragraph and no
  comment: re-wrap to 100 columns by hand and measure with Python — `awk` counts an em dash as three.
- **Never break a code span across lines** (Prettier strips the indentation and breaks the list
  item), and never re-wrap with a script that runs to the next blank line: it swallows the following
  list item. `prettier --check` passes on both; only the diff shows it.

## Keeping it true

- **After a removal or a rename, sweep three times**: the vanished identifier
  (`grep -rn "<oldName>" docs/ src/ tests/ prisma/`), the removed rule's vocabulary — explanations
  outlive identifiers in comment headers — and, for a reversed claim, its phrasing, since a claim
  worth writing once has been copied. Not every hit is deleted: chapter 1's non-goals, chapter 9's
  reversed decisions and the glossary's _Historical_ rows exist to keep a withdrawn idea named.
- **Counting words drift.** Chapter 5 counts use cases, ports, routes, modules and composition
  roots, chapter 12 repeats some, chapter 9 counts its ADRs. Count the real thing: `npm run build`
  lists the routes; use cases are `grep -cE "^export (async )?function "` over
  `src/application/*/*.ts`. Root `CLAUDE.md` and ADR-007 count the derive-don't-store exceptions
  differently (ADR-007 includes `DistributionRecord.priceCents`) — both are right.
- **The glossary records words, it does not invent them**: a term is added only if `de.ts`, a route
  or an identifier uses it.
- **A handout paragraph that a screen now explains is cut back to the fact.** Two copies of one
  argument cost most in `docs/handout/`, which DF read away from the screen.

## Records

- **After `arc42.py new-adr`**: set `Accepted` in the file and its row, re-count chapter 9's intro
  sentence and re-wrap it, then `npx prettier --write` chapter 9.
- **An ADR corrected in part is amended, not superseded** — it stays `Accepted` and gains a dated
  `> **Note (YYYY-MM-DD).**` saying what moved (ADR-016 on ADR-007). So does one whose prediction
  came true. `Superseded` is for a decision wholly replaced.
- **`docs/archiv/` is annotated, never rewritten** — a dated note after the block carrying the
  claim. **`tasks/` is frozen** (ADR-027) and not edited at all.
