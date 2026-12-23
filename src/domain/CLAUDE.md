# `src/domain/` — traps no gate names

The rules are in the root `CLAUDE.md`. These are the places where a change here goes wrong quietly.

- **Removing a field or changing a signature breaks every outer layer in the same commit**, and
  those call sites are the same task group's work: the tree is green after every group. Change the
  shape, not the behaviour. Where an old value must survive one more group, push it into the adapter
  (a `RETIRED_…` constant spread into the `create`), never keep the domain function alive for it.
  When the change _is_ the behaviour, the input it needs lands in the same commit and the body says
  why.
- **A required field every writer would have to pass usually belongs to the read model.** Split the
  type (`NewCard = Omit<IssuedCard, "customerNumber">`) instead of teaching each writer the field.
- **A new `DomainErrorCode`** is the union and its class in `errors.ts` plus its tier in
  `src/app/notice-tier.ts`, whose total `Record` fails the build until the code is tiered. An error
  class nothing throws yet is still tested, in `errors.test.ts`. `errors.ts` cannot import
  `domain/card/` (a cycle), so a message writes a card number's `k` inline.
- **A new `Settings` field** reaches the repository, both seeds, the settings action and every fake
  at once. Land it with a placeholder at each call site, then fill each in where it belongs.
- **A test that merely uses a field is not a test of it.** When a field goes, re-point the tests
  that borrowed it; deleting them takes an unrelated rule and the coverage gate with them.
- **An unreachable `?? fallback` fails the 100 % branch gate.** Where a lookup cannot miss, reduce
  with a ternary; where the fallback is wanted, put it where a test already goes.
