import type {
  CampaignReminderRepository,
  Clock,
  CustomerRepository,
  DistributionRecordRepository,
  DistributionSessionRepository,
  SettingsRepository,
} from "@/application/ports";
import { systemClock } from "@/infrastructure/clock";
import { PrismaCampaignReminderRepository } from "@/infrastructure/prisma/campaign-reminder-repository";
import { prisma } from "@/infrastructure/prisma/client";
import { PrismaCustomerRepository } from "@/infrastructure/prisma/customer-repository";
import { PrismaDistributionRecordRepository } from "@/infrastructure/prisma/distribution-record-repository";
import { PrismaDistributionSessionRepository } from "@/infrastructure/prisma/distribution-session-repository";
import { PrismaSettingsRepository } from "@/infrastructure/prisma/settings-repository";

/**
 * Composition root for the Übersichten tab: what every list it counts, and the customer list
 * it hands out as a file, is read off. Only reads, so no audit log (US-38, US-52).
 */
export const overviewDeps: {
  readonly customers: CustomerRepository;
  readonly sessions: DistributionSessionRepository;
  readonly records: DistributionRecordRepository;
  readonly settings: SettingsRepository;
  readonly campaignReminders: CampaignReminderRepository;
  readonly clock: Clock;
} = {
  customers: new PrismaCustomerRepository(prisma),
  sessions: new PrismaDistributionSessionRepository(prisma),
  records: new PrismaDistributionRecordRepository(prisma),
  settings: new PrismaSettingsRepository(prisma),
  // `listCustomers` asks for it; the file states nothing about the reminder.
  campaignReminders: new PrismaCampaignReminderRepository(prisma),
  clock: systemClock,
};
