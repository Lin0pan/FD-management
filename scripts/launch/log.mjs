import { mkdirSync, renameSync, statSync } from "node:fs";
import { dirname } from "node:path";

export const LOG_LIMIT_BYTES = 5 * 1024 * 1024;

/**
 * Called only while the software does not run: launchd goes on writing to a renamed file.
 *
 * @param {string} file
 */
export function prepareLog(file) {
  mkdirSync(dirname(file), { recursive: true });
  const size = statSync(file, { throwIfNoEntry: false })?.size ?? 0;
  if (size > LOG_LIMIT_BYTES) {
    renameSync(file, `${file}.1`);
  }
}
