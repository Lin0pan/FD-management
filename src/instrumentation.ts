/**
 * Runs once when the server starts, before it answers a request — the one moment nothing has opened
 * the register, so a staged restore is swapped in here (`local_only/datensicherung`).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  const [
    { applyStagedRestore },
    { databaseBackupsFor, softwareVersion },
    { prisma },
    audit,
    clock,
  ] = await Promise.all([
    import("@/application/backup/apply-staged-restore"),
    import("@/infrastructure/backup/composition"),
    import("@/infrastructure/prisma/client"),
    import("@/infrastructure/prisma/audit-log"),
    import("@/infrastructure/clock"),
  ]);
  // Only what the use case itself could not catch lands here — say, a failure note that cannot be
  // written. The old register is then still in place and the next start tries again.
  try {
    const outcome = await applyStagedRestore({
      backups: databaseBackupsFor(prisma),
      audit: new audit.PrismaAuditLog(prisma),
      clock: clock.systemClock,
      softwareVersion,
    });
    if (outcome?.status === "restored") {
      console.info(
        `FD-Management: backup restored; the previous register is ${outcome.safetyCopy}.`,
      );
      if (outcome.unrecorded !== null) {
        console.error("FD-Management: the restore could not be logged.", outcome.unrecorded);
      }
    } else if (outcome?.status === "failed") {
      console.error(`FD-Management: restore not swapped in (${outcome.code}).`, outcome.cause);
    }
  } catch (error: unknown) {
    console.error("FD-Management: the staged restore could not be swapped in.", error);
  }
}
