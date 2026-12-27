/**
 * Which registers an e2e run drives, and in which browser engine.
 *
 * Spelled out once and imported by both `playwright.config.ts` and the specs: the config points a
 * *server* at a database while a dozen specs open the same file through Prisma, and a path spelled
 * out twice seeds one database and asserts against another.
 *
 * **One engine per invocation, not per project** (ADR-012), for two independent reasons:
 *
 * 1. **The specs read these paths at module scope**, where `testInfo` does not exist and a project's
 *    `use` block cannot reach. `process.env` does, so the engine is chosen by the environment.
 * 2. **The register is shared and ordered.** Each database is deleted and re-seeded inside
 *    `webServer.command`, which runs once per *run*, not per project — so a second project replaying
 *    the specs over the already-mutated register would fail on state rather than on rendering.
 */

/** The engines DF is supported on. Firefox is deliberately not among them — see ADR-012. */
export type EngineName = "chromium" | "webkit";

interface EngineDefinition {
  /** The Playwright device descriptor to spread into `use`. */
  readonly device: "Desktop Chrome" | "Desktop Safari";
  /**
   * The shared register's port; the isolated one takes the next number up and the round trip's sits
   * four above, clear of the other engine's two.
   */
  readonly basePort: number;
  /** Appended to every scratch filename. Empty for Chromium, so its paths never moved. */
  readonly suffix: string;
}

const ENGINES: Readonly<Record<EngineName, EngineDefinition>> = {
  chromium: { device: "Desktop Chrome", basePort: 3000, suffix: "" },
  webkit: { device: "Desktop Safari", basePort: 3002, suffix: "-webkit" },
};

function readEngine(): EngineName {
  const requested = process.env.FD_E2E_ENGINE;
  if (requested === undefined) return "chromium";
  if (requested in ENGINES) return requested as EngineName;
  // Loudly, rather than silently falling back: a typo here would otherwise run Chromium twice and
  // report a green WebKit gate that never ran.
  throw new Error(
    `FD_E2E_ENGINE must be one of ${Object.keys(ENGINES).join(", ")}, not ${JSON.stringify(requested)}`,
  );
}

/** The engine this invocation drives, from `FD_E2E_ENGINE`; Chromium when unset. */
export const ENGINE: EngineName = readEngine();

/** The device descriptor key for {@link ENGINE}, spread into the project's `use`. */
export const DEVICE = ENGINES[ENGINE].device;

/** One server: the port it listens on, the register behind it, and its pinned-clock file. */
export interface Register {
  readonly port: number;
  readonly database: string;
  readonly now: string;
}

function register(offset: number, kind: string): Register {
  const { basePort, suffix } = ENGINES[ENGINE];
  return {
    port: basePort + offset,
    database: `data/e2e${suffix}${kind}.db`,
    now: `data/e2e${suffix}${kind}-now.txt`,
  };
}

/** The shared register: everything except the specs listed under {@link ISOLATED_SPECS}. */
export const SHARED: Register = register(0, "");

/** The register a spec may own outright — empty at boot, and nobody else's assertions ride on it. */
export const ISOLATED: Register = register(1, "-isolated");

/**
 * The register a restore replaces (US-48.10). A directory of its own, because the safety copies
 * land in a folder beside the register file, and beside the others that folder would be shared.
 */
const ROUND_TRIP_DIRECTORY = `data/e2e${ENGINES[ENGINE].suffix}-round-trip`;
export const ROUND_TRIP: Register = {
  port: ENGINES[ENGINE].basePort + 4,
  database: `${ROUND_TRIP_DIRECTORY}/fd.db`,
  now: `${ROUND_TRIP_DIRECTORY}/now.txt`,
};

/** The folder the round trip's restores keep their safety copies in. */
export const ROUND_TRIP_SAFETY_COPIES = `${ROUND_TRIP_DIRECTORY}/sicherheitskopien`;

/**
 * The specs that need the watchdog, and so run against {@link ROUND_TRIP}: the one that restores a
 * backup, whose server stops on purpose, and the one about where `scripts/start.mjs` listens.
 */
export const ROUND_TRIP_SPECS = ["**/backup-round-trip.spec.ts", "**/localhost-only.spec.ts"];

/**
 * The specs that own their register. Add one only when it must state something the *whole* register
 * decides — the quota, every slot being taken, how many afternoons have been held, which
 * afternoons the overview lists, that nothing is due, that a campaign reminder is on, or that no
 * backup was ever made — because the isolated project costs a second Next server for the whole run.
 *
 * The specs here **share** that register and each empties it in its own `beforeAll`, which is what
 * makes sharing safe and is required anyway: all of them are `mode: "serial"`, and a CI retry
 * replays the block against the register the previous attempt filled.
 */
export const ISOLATED_SPECS = [
  "**/backup-reminder.spec.ts",
  "**/campaign-reminder.spec.ts",
  "**/cards-to-print.spec.ts",
  "**/counter-fit.spec.ts",
  "**/no-shows.spec.ts",
  "**/number-group.spec.ts",
  "**/overviews.spec.ts",
  "**/session-detail.spec.ts",
  "**/waiting-list.spec.ts",
];
