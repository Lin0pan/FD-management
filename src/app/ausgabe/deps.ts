import type {
  AuditLog,
  CampaignReminderRepository,
  CertificateRepository,
  CertificateTypeRepository,
  Clock,
  CustomerRepository,
  DatabaseBackups,
  DistributionRecordRepository,
  DistributionSessionRepository,
  ReminderLogRepository,
  SettingsRepository,
} from "@/application/ports";
import { databaseBackupsFor } from "@/infrastructure/backup/composition";
import { systemClock } from "@/infrastructure/clock";
import { PrismaAuditLog } from "@/infrastructure/prisma/audit-log";
import { PrismaCampaignReminderRepository } from "@/infrastructure/prisma/campaign-reminder-repository";
import { PrismaCertificateRepository } from "@/infrastructure/prisma/certificate-repository";
import { PrismaCertificateTypeRepository } from "@/infrastructure/prisma/certificate-type-repository";
import { prisma } from "@/infrastructure/prisma/client";
import { PrismaCustomerRepository } from "@/infrastructure/prisma/customer-repository";
import { PrismaDistributionRecordRepository } from "@/infrastructure/prisma/distribution-record-repository";
import { PrismaDistributionSessionRepository } from "@/infrastructure/prisma/distribution-session-repository";
import { PrismaReminderLogRepository } from "@/infrastructure/prisma/reminder-log-repository";
import { PrismaSettingsRepository } from "@/infrastructure/prisma/settings-repository";

/**
 * Composition root for the distribution screen: the one place the real adapters are chosen.
 *
 * The prices come from the settings history; the counter lookup adds the customer register, the
 * running session and — to show a hand-out already recorded at it beside the serve action,
 * whether this session's certificate reminder is already logged, and the campaign reminder's
 * checkbox (US-40) — the reading side of the distribution and reminder stores. It holds no audit log: the page only ever reads, and every
 * write is the separate `counterActionDeps` below, so the page cannot write even by mistake
 * (US-04.2, FR-4).
 */
export const distributionDeps: {
  readonly customers: CustomerRepository;
  readonly settings: SettingsRepository;
  readonly records: DistributionRecordRepository;
  readonly reminders: ReminderLogRepository;
  readonly sessions: DistributionSessionRepository;
  readonly certificateTypes: CertificateTypeRepository;
  readonly campaignReminders: CampaignReminderRepository;
  readonly clock: Clock;
} = {
  customers: new PrismaCustomerRepository(prisma),
  settings: new PrismaSettingsRepository(prisma),
  records: new PrismaDistributionRecordRepository(prisma),
  reminders: new PrismaReminderLogRepository(prisma),
  sessions: new PrismaDistributionSessionRepository(prisma),
  certificateTypes: new PrismaCertificateTypeRepository(prisma),
  campaignReminders: new PrismaCampaignReminderRepository(prisma),
  clock: systemClock,
};

/**
 * Composition root for the counter's server actions — the write path, kept apart from the page's
 * read deps above. This is the only object in the distribution screen that carries the audit log
 * and the writable stores: the distribution records (serve, correct), the reminder trail, the
 * certificate history (US-06.4), the campaign reminder's ticks (US-40) and the backups, asked
 * whether a restore waits to replace the register (US-48.5).
 */
export const counterActionDeps: {
  readonly customers: CustomerRepository;
  readonly settings: SettingsRepository;
  readonly records: DistributionRecordRepository;
  readonly reminders: ReminderLogRepository;
  readonly sessions: DistributionSessionRepository;
  readonly certificates: CertificateRepository;
  readonly campaignReminders: CampaignReminderRepository;
  readonly audit: AuditLog;
  readonly backups: DatabaseBackups;
  readonly clock: Clock;
} = {
  customers: new PrismaCustomerRepository(prisma),
  settings: new PrismaSettingsRepository(prisma),
  records: new PrismaDistributionRecordRepository(prisma),
  reminders: new PrismaReminderLogRepository(prisma),
  sessions: new PrismaDistributionSessionRepository(prisma),
  certificates: new PrismaCertificateRepository(prisma),
  campaignReminders: new PrismaCampaignReminderRepository(prisma),
  audit: new PrismaAuditLog(prisma),
  backups: databaseBackupsFor(prisma),
  clock: systemClock,
};
