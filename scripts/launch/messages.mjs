// @ts-check
/**
 * What the icon says, in German. Not in `src/i18n/de.ts`: that is the dictionary of the built
 * application, and these are needed when there is no build.
 */

const REPORT = "Bitte machen Sie ein Bildschirmfoto von dieser Meldung und melden Sie sich.";

/**
 * Everything a click can be refused for.
 *
 * @typedef {import("./preflight.mjs").Problem | "PORT_TAKEN" | "REGISTER_LOST" | "START_FAILED"} Reason
 */

/** @type {Readonly<Record<Exclude<Reason, "REGISTER_LOST" | "START_FAILED">, string>>} */
const REASONS = {
  NODE_VERSION: "Die benötigte Version von Node fehlt auf diesem Rechner.",
  PACKAGES_MISSING: "Die Software ist nicht vollständig installiert: Die Programmpakete fehlen.",
  PACKAGES_FOREIGN:
    "Die Software ist nicht vollständig installiert: Die Programmpakete gehören zu einem anderen " +
    "Betriebssystem.",
  ENV_MISSING: "Die Software ist nicht vollständig installiert: Die Konfiguration (.env) fehlt.",
  BUILD_MISSING: "Die Software ist nicht vollständig installiert: Sie wurde noch nicht gebaut.",
  REGISTER_MISSING:
    "Die Datei mit den Kundendaten wurde nicht gefunden. Es wurde keine neue angelegt.",
  REGISTER_MISMATCH:
    "Die Kundendaten und die Software passen nicht zusammen: Sie haben verschiedene Versionen. " +
    "An den Daten wurde nichts verändert.",
  REGISTER_UNREADABLE:
    "Die Datei mit den Kundendaten lässt sich nicht lesen. An ihr wurde nichts verändert.",
  PORT_TAKEN: "Ein anderes Programm benutzt den Anschluss, den die Software braucht.",
};

/** @param {Reason} reason @param {string} logFile @returns {string} */
export function refusal(reason, logFile) {
  if (reason === "START_FAILED") {
    return (
      "FD-Management konnte nicht gestartet werden.\n\n" +
      `Was dabei geschah, steht in dieser Datei:\n${logFile}\n\n${REPORT}`
    );
  }
  if (reason === "REGISTER_LOST") {
    return (
      "FD-Management läuft, aber die Datei mit den Kundendaten fehlt.\n\n" +
      `Bitte geben Sie nichts mehr ein.\n\n${REPORT}`
    );
  }
  return `FD-Management wurde nicht gestartet.\n\n${REASONS[reason]}\n\n${REPORT}`;
}

export const askRestart =
  "FD-Management antwortet nicht.\n\nGespeicherte Daten bleiben beim Neustart erhalten.";

/** The applet's own, for when Node or the project folder is gone and nothing here can run. */
export const notFound =
  "FD-Management wurde auf diesem Rechner nicht gefunden. Vielleicht wurde der Programmordner " +
  `verschoben, oder das Hilfsprogramm Node wurde entfernt.\n\n${REPORT}`;

export const buttons = { restart: "Neu starten", cancel: "Abbrechen", close: "OK" };
