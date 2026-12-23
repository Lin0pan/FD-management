# `src/infrastructure/` — traps no gate names

The rules are in the root `CLAUDE.md`; schema, migrations and seeds have their own notes in
`prisma/CLAUDE.md`.

- **A Prisma `P2002` may not name the constraint that broke.** Where two unique indexes cover the
  row SQLite reports one, not necessarily the declared one, and a nested write reports the root
  model (a card refused inside `customer.create` says `Customer`). Match `meta.target` for the shape,
  then ask the database the question that tells the faults apart (`card-repository.ts`'s `issue`).
- **A partial unique index on an expression** is how „at most one row in state X" is said in SQLite.
  Its `P2002` names the index, not a column, and the winning row is not in the error — a refusal
  naming it costs one more read (`distribution-session-repository.ts`).
