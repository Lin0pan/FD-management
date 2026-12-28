# Contributing to FD-Management

FD-Management is the operations software for the Delbrücker Füllhorn food bank: customer
administration, eligibility checks, and food-distribution tracking. It is small, long-lived, and may
one day be maintained by a different developer — so the priorities are **maintainability, high test
coverage, and reliability** over cleverness or breadth.

Read [`docs/architecture/`](./docs/architecture/README.md) first — twelve arc42 chapters plus the
decision records, covering what the system is for, how it is built and why. This file explains the
day-to-day workflow and, more importantly, **why each quality gate exists**.

The coding standard itself — architecture rules, style, testing approach, git conventions, the
definition of done — lives in the repository-root `CLAUDE.md`. It is stated once there and binds
humans and agents alike; this file does not restate it.

## Getting started

Requires **Node 26** — from [nodejs.org](https://nodejs.org/en/download), or through a version
manager such as [nvm](https://github.com/nvm-sh/nvm) or [fnm](https://github.com/Schniz/fnm), which
pick the version up from `.nvmrc` (`nvm use`). npm ships with Node; nothing else is needed to run
the app.

```bash
npm run setup               # everything below, in the order that works
npm run dev                 # http://localhost:3000
```

`npm run setup` ([`scripts/setup.mjs`](./scripts/setup.mjs)) runs five steps, each idempotent, so it
is safe on a fresh clone and on a checkout you have had for months:

| Step                        | Notes                                                        |
| --------------------------- | ------------------------------------------------------------ |
| `npm install`               | also installs the Husky git hooks via the `prepare` script   |
| create `.env`               | copied from `.env.example`; an existing `.env` is left alone |
| `npx prisma generate`       | **after** `.env` — see below                                 |
| `npx prisma migrate deploy` | creates `data/fd.db` from the committed migrations           |
| `npm run db:seed`           | seeds the provisional settings version, no-op if one exists  |

The third step is why this is a script and not a list here. `prisma generate` records where to read
`DATABASE_URL` from at the moment it runs, so it has to follow `.env` — and the client `npm install`
generates for itself, before `.env` exists, cannot resolve it. The resulting failure is confusing
rather than obvious: `migrate deploy` succeeds, because the Prisma **CLI** loads `.env` by itself,
and then `db:seed` dies with `Environment variable not found: DATABASE_URL` against a database that
was migrated correctly a second earlier. CI never hits it — every job runs `npx prisma generate`
explicitly after `npm ci` ([`ci.yml`](./.github/workflows/ci.yml)).

**On Windows** `npm run setup` works the same way, with one thing to clear first. A stock Windows
install has PowerShell's execution policy at `Restricted`, and npm ships its entry points as
PowerShell scripts, so `npm` fails before the project is ever reached — _"npm.ps1 cannot be loaded
because running scripts is disabled on this system"_, in the system language. Allow local scripts
once, per user, no administrator needed:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

`RemoteSigned` runs scripts written locally and still demands a signature on anything downloaded.
Nothing else about the setup differs; `npm.cmd` and `npx.cmd` sidestep the policy if you would
rather not change it.

The E2E suite needs one thing more, once, before the first `npm run test:e2e`:

```bash
npx playwright install --with-deps chromium webkit
```

Those are browser binaries, not npm packages, which is why `npm install` does not fetch them and why
`npm run setup` deliberately leaves them out — they are a large download that nobody needs in order
to run the app. The devcontainer ([`devcontainer.json`](./.devcontainer/devcontainer.json)) and CI
([`ci.yml`](./.github/workflows/ci.yml)) each run it themselves.

**Two engines, because DF is supported on two** ([ADR-012](./docs/architecture/adr/012-support-safari-and-chromium-based-browsers.md)):
WebKit stands in for the Safari they use today, Chromium for the browser a replacement machine would
bring. They run as **separate invocations**, not as two projects in one run:

```bash
npm run test:e2e            # Chromium
npm run test:e2e:webkit     # WebKit — Safari's engine
```

Each invocation drives registers of its own — its own ports, its own SQLite files — so the two can
never move each other's customer numbers. [`tests/e2e/registers.ts`](./tests/e2e/registers.ts) is the
single place that decides which, and explains why a second Playwright _project_ could not have done
the job.

> **WebKit is not Safari.** It is the same engine without Apple's shell, so it catches rendering and
> scripting differences but cannot show you the real macOS date picker — and `<input type="date">`
> is this app's most common field. Before calling UI work done, look at it in Safari on a Mac.

To click around with something to look at, add the demo register — twenty synthetic households with
a hand-out history, blocks, archives and lapsed certificates:

```bash
npm run db:demo             # refuses if the register already holds customers
npm run db:demo -- --reset  # wipes the register, waiting list and audit log first
```

It prints a table of what it created and why each household is there. **Never point it at DF's
database**: it is a development fixture and `--reset` deletes customer data outright.

## Everyday commands

| Command                       | What it does                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------- |
| `npm run setup`               | Install, `.env`, generate, migrate, seed — idempotent                                       |
| `npm run dev`                 | Next.js dev server — needs no build                                                         |
| `npm run build`               | Production build; only needed after the code changes                                        |
| `npm start`                   | Serves the **last** build, so rebuild first if the code moved                               |
| `bash scripts/install-mac.sh` | Installs a whole Mac, from Node to the Dock icon                                            |
| `npm run install:mac`         | Sets up the Dock icon alone                                                                 |
| `npm run lint`                | ESLint                                                                                      |
| `npm run typecheck`           | `tsc --noEmit`                                                                              |
| `npm test`                    | Vitest unit suite (domain + application)                                                    |
| `npm run test:coverage`       | Vitest with coverage (thresholds enforced)                                                  |
| `npm run test:e2e`            | Playwright on **Chromium** vs. the built app + throwaway SQLite dbs (browser install first) |
| `npm run test:e2e:webkit`     | The same suite on **WebKit** (Safari's engine), on registers of its own                     |
| `npm run format`              | Prettier write                                                                              |
| `npm run arc42:check`         | The structure and ADR-index check CI runs over `docs/architecture/`                         |
| `npm run db:demo`             | Seed twenty synthetic households to click around with                                       |

## Architecture in one paragraph

Hexagonal-lite ([chapter 5](./docs/architecture/05-building-block-view.md)). The **domain layer imports nothing
from Next.js, React or Prisma** — it is pure TypeScript, unit-tested in milliseconds. `application/`
holds use cases and the repository interfaces (`ports.ts`) they need; `infrastructure/` is the only
place that touches Prisma, the filesystem, or the wall clock; `app/` is a thin Next.js adapter. Push
logic _down_ — logic in `app/` is a smell.

## Test-driven development

- `domain/` — strict TDD, pure functions, no I/O. TDD the **invariant-breaking case first**
  (duplicate customer number, two active cards, a descending egg staircase) before the happy path.
- `application/` — TDD against hand-written fakes (prefer fakes over mock libraries); let `ports.ts`
  interfaces **emerge** from test needs.
- `infrastructure/` — test-after, thin integration tests vs. a throwaway SQLite file.
- `app/` — test-after or cover via Playwright E2E.
- Time-dependent rules (13th birthday, certificate expiry, stamping a settings change)
  read "now" through an injectable **clock** so tests are deterministic — never call `new Date()` in
  domain code.
- **Test data is synthetic only** (Faker) — never real customer or certificate data in fixtures.

## Git hooks (Husky)

- **pre-commit** → `lint-staged`: `eslint --fix` + `prettier --write` on staged files.
- **pre-push** → `npm test`: the unit suite must pass before a push.

## CI pipeline (`.github/workflows/ci.yml`)

Seven jobs run on every PR to `main`. Wire **`lint-and-typecheck`, `unit-tests`, `build` and
`e2e-tests`** as the required branch-protection checks — `e2e-tests` is a thin aggregate over the
`e2e` matrix, and it exists precisely so the required context does not change when an engine is
added:

| Job                  | Gate                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `lint-and-typecheck` | ESLint + `tsc --noEmit` + `prisma validate`                                                                       |
| `unit-tests`         | `vitest --coverage`, thresholds scoped to domain + application                                                    |
| `build`              | `next build`                                                                                                      |
| `e2e` (matrix)       | Playwright vs. the built app + fresh seeded SQLite files — **one leg per engine** (Chromium, WebKit), in parallel |
| `e2e-tests`          | Aggregates the two legs into the single check `main` requires                                                     |
| `docs-check`         | `arc42.py check` over `docs/architecture/`                                                                        |
| `openspec`           | `openspec validate --all --strict`, and the committed skills match the pinned OpenSpec version                    |

CodeQL, Dependabot, and GitHub secret scanning run alongside.

### Why the gates are shaped this way

- **Coverage is scoped to `src/domain` + `src/application`.** Near-100% there is a _consequence_ of
  TDD on pure logic, not a number to chase across UI and infrastructure where it would only invite
  low-value tests. The threshold guards the layers that carry the business rules.
- **The audit log records no actor.** DF has ruled out login, so the system cannot tell its 3–4
  staff apart. State-change records answer _what / when / why_, never _who_. Do not add an actor
  field unless login is introduced (it would be an additive change).
- **The domain layer must not import Next.js / React / Prisma** ("framework insurance"): if the
  framework is ever replaced, only `src/app/` is thrown away. This is enforced by ESLint
  (`fd/domain-boundary` / `fd/application-boundary` in `eslint.config.mjs`, proved by
  `src/architecture.test.ts`), so a violation fails `npm run lint` and CI rather than waiting for a
  reviewer to notice. The same configs ban wall-clock reads outside `src/infrastructure`.
- **Business rules are configurable data, not constants.** The prices per head, the Maximalpreis,
  the quota `N` and the egg allowance live in the database, editable in the UI — never hard-coded. A
  change applies immediately; superseded versions are kept as history.
- **Money is integer cents, never floats.** See `src/domain/money.ts`.

## Specifying work with OpenSpec

What the software must do is specified with [OpenSpec](https://github.com/Fission-AI/OpenSpec)
([ADR-027](./docs/architecture/adr/027-specify-with-openspec-not-prds-and-a-ralph-loop.md)).
`openspec/specs/` states how the system behaves **now**, one spec per capability; `openspec/changes/`
holds the changes in flight, each with a proposal, delta specs, a design and a task list. Archiving a
change merges its deltas into the specs. The PRDs in `tasks/` (US-01 to US-48) are frozen: read them
for the history of a rule, never edit them.

The CLI is a pinned devDependency, so always run it as `npx openspec`. Its agent skills are
committed under `.agents/skills/` (linked from `.claude/skills/`) and are driven from Claude Code:
`/openspec-explore` → `/openspec-propose` → `/openspec-apply-change` → `/openspec-archive-change`.
The project's rules for each artifact are in [`openspec/config.yaml`](./openspec/config.yaml).

**Turn telemetry off once per machine.** OpenSpec reports usage by default, and the setting is
per user, not per project — there is no key the repository could set for you:

```bash
npx openspec config set telemetry.enabled false   # or export OPENSPEC_TELEMETRY=0
```

CI turns it off by itself.

**An OpenSpec bump is never just the version number.** When Dependabot (or you) raises
`@fission-ai/openspec`, run `npx openspec update` in the same PR and commit the refreshed
`.agents/skills/`; the `openspec` CI job fails while the committed skills describe a different
version than the one pinned. Read the release notes too — the tool releases weekly, and 2.0 renamed
every command.

## Making a change

1. Branch off `main` as `feat/us-NN-<slug>`, and name the OpenSpec change `us-NN-<slug>` — the story
   number is the key commits, ADRs and code comments share.
2. Explore and propose the change; review the proposal, specs, design and tasks before any code.
3. Apply it: write the failing test first for domain/application work, keep the layers clean.
4. `npm run lint && npm run typecheck && npm run test:coverage && npm run build` locally. If the
   change touched the UI, run `npm run test:e2e` **and** `npm run test:e2e:webkit`.
5. Archive the change as the last commit, then open the PR — code and its spec land together.
   Ensure every CI check is green before merge — both `e2e` legs included.
