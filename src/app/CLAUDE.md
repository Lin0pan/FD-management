# `src/app/` — traps no gate names

The rules are in the root `CLAUDE.md` and `docs/guideline/ui_styling_guide.md`. Everything below is
invisible to typecheck, lint and the unit suite; a browser is the only check.

## Forms

- **Exhaustive by construction**: `TIERS` in `notice-tier.ts` and the `SettingsChange` switch in
  `einstellungen/page.tsx` fail the build on a new member. Never add a `default` to quiet them.
- **React resets a form once its action resolves.** An uncontrolled field snaps back to its
  `defaultValue`, so one that must survive a refusal derives its default from the refusal and is
  `key`ed on it. A controlled radio or select rewinds to the attribute the server rendered, so its
  `defaultChecked`/`defaultSelected` is written by a `ref` — `number-control.tsx` argues it in full.
  Assert `hasAttribute("checked")`, not only `.checked`.
- **Enter in a `<select>` submits the form around it.** On a record screen, give selects and text
  inputs `onKeyDown={guardEnter}` (`enter-guard.ts`), or a `<details>` confirmation is skipped.
- **A radio that must not be submitted has no `name`**: left out of `FormData`, still Tab-reachable.
- **The two-step save has one shape, `reissue-controls.tsx`'s.** Copy it; do not invent a second.
- **The record renders two household blocks** — `household-editor.tsx` for an active household,
  `HouseholdReadOnly` in `kunden/[id]/page.tsx` for an archived one. A change is checked on both.
- **A `de.ts` entry may not read `de` in its own initialiser** (TS7022 makes the whole object
  `any`); lift the shared clause into a module-level function, as `eggRow` is.
- **`whitespace-nowrap` on a `Stat` value overflows its tile at 390 px** while the page's overflow
  still reads 0. Use it only on a compared pair (styling guide §4) and read the screenshot.

## Driving a screen

- **Run `playwright-cli` from the repo root**, against `npm run start`, never `next dev`.
- **Find a server with `ps aux | grep "[n]ext-server"` and kill it by pid.** `pkill -f` patterns
  match the agent's own shell and kill it; `ss` is not installed and always reports a port free. A
  leftover `next start` serves the new chunks under the old server — check before trusting a look.
  `npm run start` is the `scripts/start.mjs` watchdog, which restarts a killed server at once: find
  it with `ps aux | grep -E "[s]tart.mjs|[n]ext-server"` and kill the watchdog first, or the e2e
  suite adopts its server on port 3000 and fails all over for the wrong reason.
- **`npm run db:reset` does not reach a running server** (SQLite keeps serving the deleted file):
  restart it. A reset seeds settings only, so every record is a 404 — `npm run db:demo` prints which
  ids are which.
- **A state the application cannot reach yet** is written by a `tsx` script under `local_only/`; a
  „nothing configured" one by pinning `FD_FIXED_NOW_FILE` before the seeded version takes effect.
- **Read a screen's claims back in one `--raw eval`** returning `JSON.stringify({...})` over its
  testids; keep screenshots for what the eye is needed for. Fill the counter's Nummer by role, and
  never chain commands with `||` — the first exits 0 having filled nothing.
