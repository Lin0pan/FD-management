# `prisma/` — traps no gate names

When the history may be regenerated at all is the root `CLAUDE.md`'s „Database migrations".

- **Rewrite `init` in place, never with `migrate dev`**, which drops the hand-written tail — the
  partial unique indexes after Prisma's DDL, which `src/infrastructure/prisma/schema.test.ts` greps
  for — and renames the directory (ADR-009). In order:
  1. `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`;
  2. replace everything in `init` above `-- CreateIndex (hand-written` with that output;
  3. `git diff` the migration — anything beyond what the change meant is Prisma drifting the DDL;
  4. `npm run db:reset`.
- **Inspect the database through `npx tsx`**, with `$queryRawUnsafe` over `sqlite_master`: the
  sandbox has no `sqlite3`. Run it from inside the repo (`@prisma/client` resolves nowhere else) and
  wrap it in `async function main()` — `tsx` refuses top-level `await`.
- **Prettier cannot parse `schema.prisma`**, so nothing checks a doc comment's width there. Keep it
  to 100 columns by hand.
- **`seed.ts` writes settings only; `demo-seed.ts` writes only through use cases.** A value the demo
  needs comes from a use case's input, never an `UPDATE` afterwards. Calling almost every use case,
  it breaks on every domain deletion. A scripted household skips the counted patterns
  (`UNPAID_EVERY`, `NO_SHOW_EVERY`) while still advancing their counters; check it by querying the
  seeded database, not by reading the script.
- **Starting a session writes a distribution into every household of its groups**: an ended session
  nobody collected at is one they all missed (US-36). A fixture that needs a running session —
  `recordReminder` does — uses an afternoon that took place, never one opened for the purpose.
