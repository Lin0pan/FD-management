import type {
  AuditLog,
  CampaignReminderRepository,
  CertificateTypeRepository,
  Clock,
  CustomerCounter,
  CustomerRepository,
  DatabaseBackups,
  DistributionSessionRepository,
  ProcessControl,
  SettingsRepository,
} from "@/application/ports";
import { databaseBackupsFor, softwareVersion } from "@/infrastructure/backup/composition";
import { systemClock } from "@/infrastructure/clock";
import { PrismaAuditLog } from "@/infrastructure/prisma/audit-log";
import { PrismaCampaignReminderRepository } from "@/infrastructure/prisma/campaign-reminder-repository";
import { PrismaCertificateTypeRepository } from "@/infrastructure/prisma/certificate-type-repository";
import {
  PrismaCustomerCounter,
  PrismaCustomerRepository,
} from "@/infrastructure/prisma/customer-repository";
import { prisma } from "@/infrastructure/prisma/client";
import { PrismaDistributionSessionRepository } from "@/infrastructure/prisma/distribution-session-repository";
import { PrismaSettingsRepository } from "@/infrastructure/prisma/settings-repository";
import { nodeProcessControl } from "@/infrastructure/process-control";

/**
 * Composition root for the settings screen: the one place the real adapters are chosen.
 *
 * The route hands this object to a use case and does nothing else with it — the application layer
 * only ever sees the ports, so swapping SQLite or the clock touches this file alone.
 */
export const settingsDeps: {
  readonly settings: SettingsRepository;
  readonly clock: Clock;
  readonly customers: CustomerCounter;
  readonly audit: AuditLog;
  readonly certificateTypes: CertificateTypeRepository;
} = {
  settings: new PrismaSettingsRepository(prisma),
  clock: systemClock,
  customers: new PrismaCustomerCounter(prisma),
  audit: new PrismaAuditLog(prisma),
  certificateTypes: new PrismaCertificateTypeRepository(prisma),
};

/**
 * The campaign reminder's section of the same screen (US-40). An object of its own because its
 * progress reads the register itself, where the policy's `customers` above only counts it.
 */
export const campaignReminderDeps: {
  readonly campaignReminders: CampaignReminderRepository;
  readonly customers: CustomerRepository;
  readonly audit: AuditLog;
  readonly clock: Clock;
} = {
  campaignReminders: new PrismaCampaignReminderRepository(prisma),
  customers: new PrismaCustomerRepository(prisma),
  audit: new PrismaAuditLog(prisma),
  clock: systemClock,
};

/**
 * The Datensicherung section: a backup handed out, and a restore staged for the next start — never
 * while an afternoon runs, hence `sessions`.
 */
export const backupDeps: {
  readonly backups: DatabaseBackups;
  readonly audit: AuditLog;
  readonly clock: Clock;
  readonly process: ProcessControl;
  readonly sessions: DistributionSessionRepository;
  readonly softwareVersion: string;
} = {
  backups: databaseBackupsFor(prisma),
  audit: new PrismaAuditLog(prisma),
  clock: systemClock,
  process: nodeProcessControl,
  sessions: new PrismaDistributionSessionRepository(prisma),
  softwareVersion,
};
