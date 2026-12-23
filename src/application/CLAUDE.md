# `src/application/` — traps no gate names

The rules are in the root `CLAUDE.md`. These are the places where a change here goes wrong quietly.

- **A transaction cannot span two ports.** There is no unit of work, and `$transaction` appears only
  inside adapters, so an invariant across two repositories is kept by ordering plus idempotence and
  the order is stated on the port (`freezeSession`). Never let one adapter write another's table.
- **A new port method breaks every hand-written fake.** Stub it as
  `Promise.reject(new Error("… has a suite of its own"))`, not a no-op, so a use case that starts
  calling it fails loudly in the suites with no business exercising it.
- **A use case that stops needing a port stops declaring it.** Composition roots are wider than any
  `Deps`, so no call site changes, and the fake leaves the suite with the dependency.
- **Load a household's history once per use case** and derive everything from that one read.
- **A test of what others read after X belongs in X's suite**, driving the real use case rather than
  a fixture shaped like its outcome. And a fake keeps the adapter's rule for a derived value (a
  card's slot comes off the customer row): a fake that lets the caller state it turns every fixture
  into a place to disagree.
