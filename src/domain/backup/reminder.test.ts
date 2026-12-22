import { describe, expect, it } from "vitest";
import { backupReminder } from "./reminder";

/** 10:00 in Berlin in winter. */
const BACKUP = new Date("2026-11-03T09:00:00.000Z");
const ended = (iso: string) => ({ endedAt: new Date(iso) });

describe("backupReminder", () => {
  it("is due for ever when no backup was ever made", () => {
    expect(backupReminder(null, [], BACKUP)).toEqual({ kind: "NEVER" });
    expect(backupReminder(null, [ended("2026-11-03T15:00:00.000Z")], BACKUP)).toEqual({
      kind: "NEVER",
    });
  });

  it("is up to date while no session has ended since the backup", () => {
    expect(backupReminder(BACKUP, [], new Date("2026-11-20T09:00:00.000Z"))).toEqual({
      kind: "UP_TO_DATE",
    });
  });

  it("is due once a session has ended after the last backup", () => {
    const now = new Date("2026-11-12T09:00:00.000Z");

    expect(backupReminder(BACKUP, [ended("2026-11-05T16:00:00.000Z")], now)).toEqual({
      kind: "DUE",
      sessionsEnded: 1,
      daysSince: 9,
    });
  });

  it("is not due for a session that ended before the backup", () => {
    expect(
      backupReminder(BACKUP, [ended("2026-11-02T16:00:00.000Z")], new Date("2026-11-12T09:00Z")),
    ).toEqual({ kind: "UP_TO_DATE" });
  });

  it("is not due for a session that ended at the very instant of the backup", () => {
    expect(backupReminder(BACKUP, [{ endedAt: BACKUP }], BACKUP)).toEqual({ kind: "UP_TO_DATE" });
  });

  it("counts every session that ended since, and only those", () => {
    const sessions = [
      ended("2026-11-10T16:00:00.000Z"),
      ended("2026-11-05T16:00:00.000Z"),
      ended("2026-10-29T16:00:00.000Z"),
    ];

    expect(backupReminder(BACKUP, sessions, new Date("2026-11-12T09:00:00.000Z"))).toMatchObject({
      sessionsEnded: 2,
    });
  });

  it("counts a free session like any other", () => {
    const free = { endedAt: new Date("2026-11-05T16:00:00.000Z"), free: true };

    expect(backupReminder(BACKUP, [free], new Date("2026-11-05T17:00:00.000Z"))).toMatchObject({
      kind: "DUE",
      sessionsEnded: 1,
    });
  });

  it("does not count a running session", () => {
    expect(backupReminder(BACKUP, [{ endedAt: null }], new Date("2026-11-05T17:00Z"))).toEqual({
      kind: "UP_TO_DATE",
    });
  });

  it("is zero days on the day of the backup", () => {
    const now = new Date("2026-11-03T16:00:00.000Z");

    expect(backupReminder(BACKUP, [ended("2026-11-03T15:00:00.000Z")], now)).toMatchObject({
      daysSince: 0,
    });
  });

  it("counts a day once Berlin midnight has passed, not a full 24 hours later", () => {
    // 23:59 and 00:01 Berlin, two minutes apart.
    const lateBackup = new Date("2026-11-03T22:59:00.000Z");
    const sessions = [ended("2026-11-03T23:00:00.000Z")];

    expect(
      backupReminder(lateBackup, sessions, new Date("2026-11-03T22:59:30.000Z")),
    ).toMatchObject({ daysSince: 0 });
    expect(
      backupReminder(lateBackup, sessions, new Date("2026-11-03T23:01:00.000Z")),
    ).toMatchObject({ daysSince: 1 });
  });

  it("reads the day in Berlin, not in UTC", () => {
    // 00:30 Berlin on the 4th is still the 3rd in UTC.
    const now = new Date("2026-11-03T23:30:00.000Z");

    expect(backupReminder(BACKUP, [ended("2026-11-03T15:00:00.000Z")], now)).toMatchObject({
      daysSince: 1,
    });
  });

  it("counts 29 February as a day of its own", () => {
    const backup = new Date("2028-02-28T09:00:00.000Z");
    const sessions = [ended("2028-02-28T16:00:00.000Z")];

    expect(backupReminder(backup, sessions, new Date("2028-02-29T09:00:00.000Z"))).toMatchObject({
      daysSince: 1,
    });
    expect(backupReminder(backup, sessions, new Date("2028-03-01T09:00:00.000Z"))).toMatchObject({
      daysSince: 2,
    });
  });

  it("counts whole days across the change to summer time", () => {
    // 29 March 2026 has 23 hours in Berlin.
    const backup = new Date("2026-03-28T11:00:00.000Z");
    const sessions = [ended("2026-03-28T15:00:00.000Z")];

    expect(backupReminder(backup, sessions, new Date("2026-03-30T08:00:00.000Z"))).toMatchObject({
      daysSince: 2,
    });
  });
});
