# `prisma/` — traps no gate names

When the history may be regenerated at all is the root `CLAUDE.md`'s „Database migrations".

- **Regenerating `migrations/` loses the hand-written tail** — the partial unique indexes appended
  after Prisma's DDL, which `src/infrastructure/prisma/schema.test.ts` greps for. In order:
  1. delete `data/fd.db` first, or `migrate dev` refuses and writes nothing;
  2. `npx prisma migrate dev --name init --skip-seed`;
  3. slice the old file's tail from `-- CreateIndex (hand-written` and append it byte-identical;
  4. `diff` old and new SQL — anything beyond what the change meant is Prisma drifting the DDL;
  5. `npm run db:reset`, because `migrate dev` applied the SQL before the tail was appended;
  6. grep `docs/ src/ tests/` for the old `<timestamp>_init` directory name.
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
