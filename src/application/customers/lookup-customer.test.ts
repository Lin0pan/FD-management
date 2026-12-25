import { faker } from "@faker-js/faker";
import { beforeEach, describe, expect, it } from "vitest";
import type { IssuedCard } from "@/domain/card/card";
import type {
  CustomerDetails,
  CustomerStatus,
  HouseholdMemberDetails,
  NewCustomer,
  PersonalDetails,
  RegisteredCustomer,
} from "@/domain/customer/customer";
import type { Group } from "@/domain/customer/group";
import { composition } from "@/domain/customer/householdComposition";
import type {
  DistributionRecord,
  NewDistributionRecord,
} from "@/domain/distribution/distributionRecord";
import {
  createSessionGroups,
  type DistributionSession,
  type SessionSummary,
} from "@/domain/distribution/session";
import { InvalidCardNumber, NoDistributionSessionRunning } from "@/domain/errors";
import type { Cents } from "@/domain/money";
import { createSettings, type SettingsInput, type SettingsVersion } from "@/domain/policy/settings";
import type {
  ArchivedCustomer,
  CampaignReminder,
  CampaignReminderRepository,
  Clock,
  CustomerRepository,
  DistributionRecordRepository,
  DistributionSessionRepository,
  ReminderLogEntry,
  ReminderLogRepository,
  SettingsRepository,
} from "../ports";
import { lookupCustomer } from "./lookup-customer";

/**
 * Hand-written fakes and synthetic data only. The default household holds 50, which is even and
 * therefore BLUE (ADR-017); one on an odd number is refused by a session serving BLUE alone.
 */

faker.seed(20260723);

const TODAY = "2026-07-23T09:00:00.000Z";
/** The afternoon the counter is working in, and one held before it. */
const SESSION_ID = 4;
const EARLIER_SESSION_ID = 3;

class FakeSettingsRepository implements SettingsRepository {
  readonly versions: SettingsVersion[] = [];
  /** Records a write so a test can prove the counter lookup never made one. */
  appended = 0;

  constructor(...versions: SettingsVersion[]) {
    this.versions.push(...versions);
  }

  listVersions(): Promise<SettingsVersion[]> {
    return Promise.resolve([...this.versions]);
  }

  append(version: SettingsVersion): Promise<void> {
    this.appended += 1;
    this.versions.push(version);
    return Promise.resolve();
  }
}

/**
 * A register that resolves a number the way the counter needs it (US-04.2): the active holder of the
 * slot, and otherwise the most recently archived holder. `writes` counts every mutation so a test
 * can prove the read-only lookup made none.
 */
class FakeCustomerRepository implements CustomerRepository {
  readonly holders: RegisteredCustomer[] = [];
  writes = 0;

  constructor(...holders: RegisteredCustomer[]) {
    this.holders.push(...holders);
  }

  findByCustomerNumber(customerNumber: number): Promise<RegisteredCustomer | null> {
    const held = this.holders.filter((customer) => customer.customerNumber === customerNumber);
    const active = held.find((customer) => customer.status !== "ARCHIVED");
    if (active !== undefined) {
      return Promise.resolve(active);
    }
    const archived = held.filter((customer) => customer.status === "ARCHIVED");
    return Promise.resolve(archived.at(-1) ?? null);
  }

  findById(id: number): Promise<RegisteredCustomer | null> {
    return Promise.resolve(this.holders.find((customer) => customer.id === id) ?? null);
  }

  /**
   * No use case in this file browses the register (US-15.1); the method is here because the port
   * has it. Answering with nothing is honest — nothing here asks the list a question.
   */
  list(): Promise<ReadonlyArray<RegisteredCustomer>> {
    return Promise.resolve([]);
  }

  listWithStatus(status: CustomerStatus): Promise<ReadonlyArray<RegisteredCustomer>> {
    return Promise.resolve(this.holders.filter((customer) => customer.status === status));
  }

  takenActiveNumbers(): Promise<ReadonlyArray<number>> {
    return Promise.resolve(
      this.holders.filter((c) => c.status !== "ARCHIVED").map((c) => c.customerNumber),
    );
  }

  groupCounts(): Promise<{ red: number; blue: number }> {
    return Promise.resolve({ red: 0, blue: 0 });
  }

  create(customer: NewCustomer): Promise<RegisteredCustomer> {
    this.writes += 1;
    const registered = {
      ...customer,
      // The store fills the slot in: the card a registration prints is on the number it
      // just took (US-30).
      card: { ...customer.card, customerNumber: customer.customerNumber },
      id: this.holders.length + 1,
      blockReason: null,
      archiveReason: null,
      archivedAt: null,
      registeredOn: customer.card.issuedAt,
      noteAttention: false,
    };
    this.holders.push(registered);
    return Promise.resolve(registered);
  }

  /**
   * No use case in this file searches the archive (US-11.1); the method is here because the port has
   * it. Answering with nothing is honest — this register holds no archived household these tests
   * ever look for.
   */
  searchArchived(): Promise<ReadonlyArray<ArchivedCustomer>> {
    return Promise.resolve([]);
  }

  updateHousehold(id: number, members: ReadonlyArray<HouseholdMemberDetails>): Promise<void> {
    this.writes += 1;
    const index = this.holders.findIndex((customer) => customer.id === id);
    const held = this.holders[index];
    this.holders[index] = {
      ...held,
      details: { ...held.details, householdMembers: [...members] },
    };
    return Promise.resolve();
  }

  updateDetails(
    id: number,
    details: PersonalDetails,
    household: ReadonlyArray<HouseholdMemberDetails>,
  ): Promise<void> {
    this.writes += 1;
    const index = this.holders.findIndex((customer) => customer.id === id);
    const held = this.holders[index];
    this.holders[index] = {
      ...held,
      details: { ...held.details, ...details, householdMembers: [...household] },
    };
    return Promise.resolve();
  }

  updateNotes(id: number, notes: string): Promise<void> {
    this.writes += 1;
    const index = this.holders.findIndex((customer) => customer.id === id);
    const held = this.holders[index];
    this.holders[index] = { ...held, details: { ...held.details, notes } };
    return Promise.resolve();
  }

  setNoteAttention(): Promise<void> {
    return Promise.reject(new Error("the note's mark has a suite of its own"));
  }

  /** Only {@link changeCustomerNumber}'s own suite moves a household between slots (US-30). */
  changeCustomerNumber(): Promise<IssuedCard> {
    return Promise.reject(new Error("the counter reads the register, it never moves a household"));
  }

  setStatus(id: number, status: CustomerStatus, blockReason: string | null): Promise<void> {
    this.writes += 1;
    const index = this.holders.findIndex((customer) => customer.id === id);
    this.holders[index] = { ...this.holders[index], status, blockReason };
    return Promise.resolve();
  }

  archive(id: number, reason: string, archivedAt: Date): Promise<void> {
    this.writes += 1;
    const index = this.holders.findIndex((customer) => customer.id === id);
    this.holders[index] = {
      ...this.holders[index],
      status: "ARCHIVED",
      blockReason: null,
      archiveReason: reason,
      archivedAt,
    };
    return Promise.resolve();
  }
}

/**
 * A distribution store the lookup only ever reads from. `writes` counts every mutation so a test can
 * prove the read-only lookup calls no write method on it either, the same guard the customer and
 * settings fakes carry.
 */
class FakeDistributionRecordRepository implements DistributionRecordRepository {
  readonly records: DistributionRecord[] = [];
  writes = 0;

  constructor(...records: DistributionRecord[]) {
    this.records.push(...records);
  }

  listForCustomer(customerId: number): Promise<ReadonlyArray<DistributionRecord>> {
    return Promise.resolve(this.records.filter((record) => record.customerId === customerId));
  }

  listForSession(sessionId: number): Promise<ReadonlyArray<DistributionRecord>> {
    return Promise.resolve(this.records.filter((record) => record.sessionId === sessionId));
  }

  findById(recordId: number): Promise<DistributionRecord | null> {
    return Promise.resolve(this.records.find((record) => record.id === recordId) ?? null);
  }

  create(record: NewDistributionRecord): Promise<DistributionRecord> {
    this.writes += 1;
    const stored = { ...record, id: this.records.length + 1, free: false };
    this.records.push(stored);
    return Promise.resolve(stored);
  }

  setPayment(recordId: number, paidCents: Cents): Promise<DistributionRecord> {
    this.writes += 1;
    const record = this.records.find((candidate) => candidate.id === recordId);
    if (record === undefined) throw new Error("unreachable in these tests");
    const updated = { ...record, paidCents };
    this.records.splice(this.records.indexOf(record), 1, updated);
    return Promise.resolve(updated);
  }

  remove(recordId: number): Promise<void> {
    this.writes += 1;
    const record = this.records.find((candidate) => candidate.id === recordId);
    if (record !== undefined) this.records.splice(this.records.indexOf(record), 1);
    return Promise.resolve();
  }
  freezeSession(): Promise<void> {
    return Promise.reject(new Error("Freezing an afternoon has a suite of its own"));
  }

  thawSession(): Promise<void> {
    return Promise.reject(new Error("Thawing an afternoon has a suite of its own"));
  }

  summariseBySession(): Promise<ReadonlyMap<number, SessionSummary>> {
    return Promise.reject(new Error("The overview of past afternoons has a suite of its own"));
  }

  latestHandoutByCustomer(): Promise<never> {
    return Promise.reject(new Error("The customer list has a suite of its own"));
  }

  listFrozen(): Promise<never> {
    return Promise.reject(new Error("Reading a past afternoon back has a suite of its own"));
  }
}

/**
 * A reminder trail the lookup only ever reads from — it answers whether this session's reminder is
 * already on file (US-06.4), and `writes` proves the read-only lookup never logged one itself.
 */
class FakeReminderLogRepository implements ReminderLogRepository {
  readonly entries: Array<{ customerId: number; entry: ReminderLogEntry }> = [];
  writes = 0;

  constructor(...entries: Array<{ customerId: number; entry: ReminderLogEntry }>) {
    this.entries.push(...entries);
  }

  findInSession(customerId: number, sessionId: number): Promise<ReminderLogEntry | null> {
    const found = this.entries.find(
      (candidate) => candidate.customerId === customerId && candidate.entry.sessionId === sessionId,
    );
    return Promise.resolve(found?.entry ?? null);
  }

  listForSession(sessionId: number): Promise<ReadonlyArray<ReminderLogEntry>> {
    return Promise.resolve(
      this.entries
        .filter((candidate) => candidate.entry.sessionId === sessionId)
        .map((c) => c.entry),
    );
  }

  record(customerId: number, entry: ReminderLogEntry): Promise<void> {
    this.writes += 1;
    this.entries.push({ customerId, entry });
    return Promise.resolve();
  }
}

/**
 * The afternoon under way, serving whichever groups a test names — both unless it says otherwise —
 * and ordinary unless it says free.
 */
function session(
  groups: ReadonlyArray<Group> = ["RED", "BLUE"],
  free = false,
): DistributionSession {
  return {
    id: SESSION_ID,
    startedAt: new Date(TODAY),
    endedAt: null,
    groups: createSessionGroups(groups),
    free,
  };
}

/**
 * The afternoons behind the running one, newest first — the one the household's earlier hand-out
 * belongs to is the most recent of them. All five serve **both** halves, so the suite's household
 * is expected at every one of them whatever number a test gives it.
 */
const ENDED_SESSIONS: ReadonlyArray<DistributionSession> = [
  endedSession(EARLIER_SESSION_ID, "2026-07-09T09:00:00.000Z"),
  endedSession(12, "2026-06-25T09:00:00.000Z"),
  endedSession(11, "2026-06-11T09:00:00.000Z"),
  endedSession(10, "2026-05-28T09:00:00.000Z"),
  endedSession(9, "2026-05-14T09:00:00.000Z"),
];

/** One of those afternoons: started at `iso` and ended three hours later. */
function endedSession(id: number, iso: string): DistributionSession {
  const startedAt = new Date(iso);
  return {
    id,
    startedAt,
    endedAt: new Date(startedAt.getTime() + 3 * 60 * 60 * 1000),
    groups: createSessionGroups(["RED", "BLUE"]),
    free: false,
  };
}

/** The session the counter reads in; `null` is the screen between two afternoons. */
class FakeDistributionSessionRepository implements DistributionSessionRepository {
  constructor(private readonly running: DistributionSession | null = session()) {}

  findRunning(): Promise<DistributionSession | null> {
    return Promise.resolve(this.running);
  }

  lastEnded(): Promise<DistributionSession | null> {
    return Promise.resolve(ENDED_SESSIONS.at(0) ?? null);
  }

  listEnded(): Promise<ReadonlyArray<DistributionSession>> {
    return Promise.resolve(ENDED_SESSIONS);
  }

  findById(): Promise<DistributionSession | null> {
    return Promise.resolve(this.running);
  }

  start(): Promise<DistributionSession> {
    return Promise.reject(new Error("the lookup is a read; it starts nothing"));
  }

  end(): Promise<void> {
    return Promise.reject(new Error("the lookup is a read; it ends nothing"));
  }

  discard(): Promise<void> {
    return Promise.reject(new Error("the lookup is a read; it discards nothing"));
  }

  reopen(): Promise<void> {
    return Promise.reject(new Error("the lookup is a read; it reopens nothing"));
  }
}

/**
 * A hand-out from an earlier afternoon. Every fixture dated before today belongs to another session —
 * which is what the counter reads, the date being carried for the balance and the no-show count.
 */
function earlierRecord(
  iso: string,
  overrides: Partial<DistributionRecord> = {},
): DistributionRecord {
  return distributionRecord(iso, { sessionId: EARLIER_SESSION_ID, ...overrides });
}

/** A stored hand-out for customer id 1 at the running session — the record the counter reads. */
function distributionRecord(
  iso: string,
  overrides: Partial<DistributionRecord> = {},
): DistributionRecord {
  return {
    id: 7,
    customerId: 1,
    sessionId: SESSION_ID,
    date: new Date(iso),
    showedUp: true,
    paidCents: 500 as Cents,
    priceCents: 500 as Cents,
    free: false,
    ...overrides,
  };
}

function fakeClock(iso: string): Clock {
  return { now: () => new Date(iso) };
}

function settingsInput(overrides: Partial<SettingsInput> = {}): SettingsInput {
  return {
    quotaN: 240,
    pricePerGrownUp: 200,
    pricePerChild: 100,
    priceCap: null,
    eggRule: [],
    ...overrides,
  };
}

function version(overrides: Partial<SettingsInput> = {}): SettingsVersion {
  return {
    recordedAt: new Date("2026-01-01T00:00:00.000Z"),
    settings: createSettings(settingsInput(overrides)),
  };
}

function member(birthDate: string): HouseholdMemberDetails {
  return {
    firstName: faker.person.firstName(),
    lastName: faker.person.lastName(),
    birthDate: new Date(birthDate),
  };
}

/** A grown-up (born well before 2013) and a child, so the counts and the price are both non-trivial. */
const GROWN_UP = "1985-03-11T00:00:00.000Z";
const CHILD = "2020-06-01T00:00:00.000Z";

/**
 * What the default household — one grown-up — draws today at 2,00 € per grown-up. Named because the
 * balance tests read against it: the amount to pay is *this* price offset by the balance, and the
 * hand-outs behind them are priced at 5,00 € so the two can never be confused for one another.
 */
const PRICE_TODAY = 200;

interface CustomerOverrides {
  readonly customerNumber?: number;
  readonly status?: CustomerStatus;
  readonly cardIndex?: number;
  readonly certificateType?: string;
  readonly certificateValidUntil?: string;
  readonly reminderCount?: number;
  readonly notes?: string;
  readonly noteAttention?: boolean;
  readonly householdMembers?: ReadonlyArray<HouseholdMemberDetails>;
  readonly id?: number;
  /** The day the household joined, when a test needs distributions to lie behind them. */
  readonly registeredOn?: string;
}

/** A customer as the register already holds them — built directly so the status is the test's to set. */
function customerRecord(overrides: CustomerOverrides = {}): RegisteredCustomer {
  const details: CustomerDetails = {
    firstName: "Mira",
    lastName: "Aalto",
    birthDate: new Date(GROWN_UP),
    address: { street: "Hauptstraße", houseNumber: "1", zip: "33129", city: "Delbrück" },
    certificate: {
      type: overrides.certificateType ?? "Jobcenter",
      validUntil: new Date(overrides.certificateValidUntil ?? "2027-01-31T00:00:00.000Z"),
    },
    householdMembers: overrides.householdMembers ?? [member(GROWN_UP)],
    notes: overrides.notes ?? "",
  };
  return {
    id: overrides.id ?? 1,
    customerNumber: overrides.customerNumber ?? 50,
    status: overrides.status ?? "ACTIVE",
    blockReason: overrides.status === "BLOCKED" ? "gesperrt" : null,
    archiveReason: overrides.status === "ARCHIVED" ? "archiviert" : null,
    archivedAt: overrides.status === "ARCHIVED" ? new Date(TODAY) : null,
    reminderCount: overrides.reminderCount ?? 0,
    card: {
      customerNumber: overrides.customerNumber ?? 50,
      index: overrides.cardIndex ?? 1,
      issuedAt: new Date(TODAY),
      reason: "FIRST_ISSUE",
      countsAtIssue: composition(details.householdMembers, new Date(TODAY)),
      printedAt: null,
    },
    // Registered today unless a test says otherwise, so no distribution lies behind the household
    // and the no-show count of an unrelated case is zero rather than incidental.
    registeredOn: new Date(overrides.registeredOn ?? TODAY),
    noteAttention: overrides.noteAttention ?? false,
    previousCustomerId: null,
    details,
  };
}

/**
 * The campaign reminder as the reads see it: one switched on or none, and the households ticked off
 * under it. Every write has a suite of its own (`campaign-reminder.test.ts`).
 */
class FakeCampaignReminderRepository implements CampaignReminderRepository {
  active: CampaignReminder | null = null;
  readonly ticked = new Set<number>();

  findActive(): Promise<CampaignReminder | null> {
    return Promise.resolve(this.active);
  }

  start(): Promise<CampaignReminder> {
    return Promise.reject(new Error("start has a suite of its own"));
  }

  rename(): Promise<void> {
    return Promise.reject(new Error("rename has a suite of its own"));
  }

  end(): Promise<number> {
    return Promise.reject(new Error("end has a suite of its own"));
  }

  receivedCustomerIds(): Promise<ReadonlySet<number>> {
    return Promise.resolve(new Set(this.ticked));
  }

  setReceived(): Promise<void> {
    return Promise.reject(new Error("setReceived has a suite of its own"));
  }
}

describe("lookupCustomer", () => {
  let customers: FakeCustomerRepository;
  let settings: FakeSettingsRepository;
  let records: FakeDistributionRecordRepository;
  let reminders: FakeReminderLogRepository;
  let sessions: FakeDistributionSessionRepository;
  let campaignReminders: FakeCampaignReminderRepository;

  function deps(today = TODAY) {
    return {
      customers,
      settings,
      records,
      reminders,
      sessions,
      campaignReminders,
      clock: fakeClock(today),
    };
  }

  beforeEach(() => {
    customers = new FakeCustomerRepository();
    settings = new FakeSettingsRepository(version());
    records = new FakeDistributionRecordRepository();
    reminders = new FakeReminderLogRepository();
    sessions = new FakeDistributionSessionRepository();
    campaignReminders = new FakeCampaignReminderRepository();
  });

  it("reports an unassigned number as not found, not as an error", async () => {
    const result = await lookupCustomer(deps(), "50");

    expect(result.verdict.kind).toBe("NOT_FOUND");
    expect(result.customer).toBeNull();
  });

  it("resolves a bare number to the slot's active holder and clears them to serve", async () => {
    customers = new FakeCustomerRepository(customerRecord());

    const result = await lookupCustomer(deps(), "50");

    expect(result.verdict.kind).toBe("CLEAR_TO_SERVE");
    expect(result.customer?.customerNumber).toBe(50);
  });

  it("resolves a bare number to the most recent archived holder when the slot has no active one", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ id: 1, status: "ARCHIVED", notes: "left town" }),
      customerRecord({ id: 2, status: "ARCHIVED", notes: "current archived holder" }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.verdict.kind).toBe("ARCHIVED");
    expect(result.customer?.notes).toBe("current archived holder");
  });

  it("announces „Bemerkung beachten“ for a household whose mark is on", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ notes: "neue Karte aushändigen", noteAttention: true }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.noteAttention).toBe(true);
  });

  it("announces nothing for a household whose mark is off", async () => {
    customers = new FakeCustomerRepository(customerRecord({ notes: "Diabetiker" }));

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.noteAttention).toBe(false);
  });

  it("still announces the mark for a blocked household, beside the block", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ status: "BLOCKED", noteAttention: true }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.verdict.kind).toBe("BLOCKED");
    expect(result.customer?.noteAttention).toBe(true);
  });

  it("offers neither banner nor switch for an archived household, even with the mark left on", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ status: "ARCHIVED", noteAttention: true }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.verdict.kind).toBe("ARCHIVED");
    expect(result.customer?.noteAttention).toBeNull();
  });

  it("blocks a blocked customer, ahead of any other reason, carrying the stored reason", async () => {
    customers = new FakeCustomerRepository(customerRecord({ status: "BLOCKED" }));

    const result = await lookupCustomer(deps(), "50");

    // The reason recorded when the customer was blocked (US-08) reaches the verdict verbatim, so the
    // counter shows why rather than the "no reason on file" fallback.
    expect(result.verdict).toEqual({ kind: "BLOCKED", reason: "gesperrt" });
  });

  it("sends away a household the running session does not serve", async () => {
    // 51 is odd and therefore RED; this afternoon was started for BLUE alone. The calendar has no
    // part in it (US-34, FR-12).
    customers = new FakeCustomerRepository(customerRecord({ customerNumber: 51 }));
    sessions = new FakeDistributionSessionRepository(session(["BLUE"]));

    const result = await lookupCustomer(deps(), "51");

    expect(result.verdict.kind).toBe("WRONG_GROUP");
    if (result.verdict.kind !== "WRONG_GROUP") throw new Error("unreachable");
    expect(result.verdict.group).toBe("RED");
    expect(result.verdict.sessionGroups).toEqual(["BLUE"]);
  });

  it("marks a card whose index is below the current one as outdated", async () => {
    customers = new FakeCustomerRepository(customerRecord({ cardIndex: 3 }));

    const result = await lookupCustomer(deps(), "50k1");

    expect(result.verdict.kind).toBe("OUTDATED_CARD");
    if (result.verdict.kind !== "OUTDATED_CARD") throw new Error("unreachable");
    expect(result.verdict.presented.index).toBe(1);
    expect(result.verdict.current.index).toBe(3);
  });

  it("clears the current card even when a full card number was typed", async () => {
    customers = new FakeCustomerRepository(customerRecord({ cardIndex: 3 }));

    const result = await lookupCustomer(deps(), "50k3");

    expect(result.verdict.kind).toBe("CLEAR_TO_SERVE");
  });

  it("clears an expired certificate to serve, with a reminder rather than a refusal", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ certificateValidUntil: "2026-07-22T00:00:00.000Z", reminderCount: 2 }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.verdict.kind).toBe("CLEAR_TO_SERVE_CERTIFICATE_EXPIRED");
    if (result.verdict.kind !== "CLEAR_TO_SERVE_CERTIFICATE_EXPIRED")
      throw new Error("unreachable");
    expect(result.verdict.validUntil).toEqual(new Date("2026-07-22T00:00:00.000Z"));
    expect(result.verdict.reminderCount).toBe(2);
  });

  it("answers already served today for a household that has collected today", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(distributionRecord("2026-07-23T07:30:00.000Z"));

    const result = await lookupCustomer(deps(), "50");

    expect(result.verdict.kind).toBe("ALREADY_SERVED");
  });

  it("clears a household that collected at an earlier session, not this one", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(earlierRecord("2026-07-22T21:59:00.000Z"));

    const result = await lookupCustomer(deps(), "50");

    expect(result.verdict.kind).toBe("CLEAR_TO_SERVE");
  });

  it("states a lapsed certificate on a household the verdict now reports as already served", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ id: 1, certificateValidUntil: "2026-07-22T00:00:00.000Z" }),
    );
    records = new FakeDistributionRecordRepository(distributionRecord("2026-07-23T07:30:00.000Z"));

    const result = await lookupCustomer(deps(), "50");

    expect(result.verdict.kind).toBe("ALREADY_SERVED");
    expect(result.customer?.certificateExpired).toBe(true);
  });

  it("states a certificate valid through today as not expired", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ id: 1, certificateValidUntil: "2026-07-23T00:00:00.000Z" }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.certificateExpired).toBe(false);
  });

  it("states the certificate type as recorded", async () => {
    customers = new FakeCustomerRepository(customerRecord({ certificateType: "Wohngeldbescheid" }));

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.certificateType).toBe("Wohngeldbescheid");
  });

  it("states a certificate that runs out soon as expiring soon", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ certificateValidUntil: "2026-08-10T00:00:00.000Z" }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.certificateState).toBe("EXPIRING_SOON");
  });

  it("states the last hand-out of a household served today as today", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { id: 1 }),
      distributionRecord("2026-07-23T07:30:00.000Z", { id: 2 }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.lastHandoutAt).toEqual(new Date("2026-07-23T07:30:00.000Z"));
  });

  it("has no last hand-out for a household never served", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.lastHandoutAt).toBeNull();
  });

  it("derives the counts and the price from the household and today's settings", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ householdMembers: [member(GROWN_UP), member(GROWN_UP), member(CHILD)] }),
    );

    const result = await lookupCustomer(deps(), "50");

    // Two grown-ups and one child under a price of 200/100 per head.
    expect(result.customer?.grownUps).toBe(2);
    expect(result.customer?.children).toBe(1);
    expect(result.customer?.priceCents).toBe(500);
  });

  it("states the eggs the household receives, counting every member whatever their age", async () => {
    settings = new FakeSettingsRepository(
      version({
        eggRule: [
          { minPersons: 3, eggs: 6 },
          { minPersons: 5, eggs: 12 },
        ],
      }),
    );
    customers = new FakeCustomerRepository(
      customerRecord({ householdMembers: [member(GROWN_UP), member(GROWN_UP), member(CHILD)] }),
    );

    const result = await lookupCustomer(deps(), "50");

    // Three persons — the child counts towards the eggs, though not towards the grown-ups.
    expect(result.customer?.eggs).toBe(6);
  });

  it("counts a member who has since turned 13 as a grown-up, never a stored number", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ householdMembers: [member("2013-08-01T00:00:00.000Z")] }),
    );

    const result = await lookupCustomer(deps("2026-08-01T09:00:00.000Z"), "50");

    expect(result.customer?.grownUps).toBe(1);
    expect(result.customer?.children).toBe(0);
  });

  it("notes that the card still prints counts a 13th birthday has overtaken", async () => {
    // Printed while the member was twelve; looked up after their birthday, with nothing written in
    // between — the counts on the screen moved, the piece of card in their pocket did not.
    customers = new FakeCustomerRepository(
      customerRecord({ householdMembers: [member(GROWN_UP), member("2013-08-01T00:00:00.000Z")] }),
    );

    const result = await lookupCustomer(deps("2026-08-01T09:00:00.000Z"), "50");

    expect(result.customer?.staleCard).toBe("AGE_13");
    expect(result.customer?.countsOnCard).toEqual({ grownUps: 1, children: 1 });
    expect(result.customer?.grownUps).toBe(2);
    expect(result.customer?.children).toBe(0);
  });

  it("notes nothing when the card still prints what the household is", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ householdMembers: [member(GROWN_UP), member(CHILD)] }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.staleCard).toBeNull();
  });

  it("names the week printed on the card — the slot it was printed under, not a stored word", async () => {
    customers = new FakeCustomerRepository(customerRecord());

    const result = await lookupCustomer(deps(), "50");

    // Both come from `groupOf`, one off the card's slot and one off the household's, so while a
    // household holds the slot their card was printed on the two cannot disagree — and the card
    // never falls stale for its week (US-31).
    expect(result.customer?.groupOnCard).toBe("BLUE");
    expect(result.customer?.group).toBe("BLUE");
    expect(result.customer?.staleCard).toBeNull();
  });

  it("names the group printed on a superseded card, not today's", async () => {
    // The household holds `50k3` and the volunteer is handed `50k1`, an earlier card of the same
    // run. The week named is the one printed on **that** piece of card — read off its own slot, the
    // way `readCard` reads every number in a run (US-30.5) — and it never has to be looked up
    // against a stored word. A card printed under a slot the household has since left never gets
    // this far: a card number resolves through the slot, and the slot has been released (US-04.2).
    customers = new FakeCustomerRepository(customerRecord({ customerNumber: 50, cardIndex: 3 }));

    const result = await lookupCustomer(deps(), "50k1");

    expect(result.verdict.kind).toBe("OUTDATED_CARD");
    expect(result.customer?.groupOnCard).toBe("BLUE");
  });

  it("carries everything the screen shows below the verdict", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ cardIndex: 3, reminderCount: 1, notes: "ruft vorher an" }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer).toMatchObject({
      firstName: "Mira",
      lastName: "Aalto",
      customerNumber: 50,
      group: "BLUE",
      status: "ACTIVE",
      reminderCount: 1,
      notes: "ruft vorher an",
      cardNumber: "50k3",
      certificateValidUntil: new Date("2027-01-31T00:00:00.000Z"),
    });
  });

  it("carries the block reason, so the counter can offer to lift the block it just read out", async () => {
    customers = new FakeCustomerRepository(customerRecord({ status: "BLOCKED" }));

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.blockReason).toBe("gesperrt");
  });

  it("carries no block reason for a household that is not blocked", async () => {
    customers = new FakeCustomerRepository(customerRecord());

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.blockReason).toBeNull();
  });

  it("refuses a query that is neither a customer number nor a card number", async () => {
    await expect(lookupCustomer(deps(), "Müller")).rejects.toThrow(InvalidCardNumber);
  });

  it("writes nothing to any repository, on every verdict branch", async () => {
    const branches: ReadonlyArray<readonly [FakeCustomerRepository, string]> = [
      [new FakeCustomerRepository(), "50"], // NOT_FOUND
      [new FakeCustomerRepository(customerRecord({ status: "ARCHIVED" })), "50"], // ARCHIVED
      [new FakeCustomerRepository(customerRecord({ status: "BLOCKED" })), "50"], // BLOCKED
      [new FakeCustomerRepository(customerRecord({ customerNumber: 51 })), "51"], // WRONG_GROUP
      [new FakeCustomerRepository(customerRecord({ cardIndex: 3 })), "50k1"], // OUTDATED_CARD
      [
        new FakeCustomerRepository(
          customerRecord({ certificateValidUntil: "2026-07-22T00:00:00.000Z" }),
        ),
        "50",
      ], // CLEAR_TO_SERVE_CERTIFICATE_EXPIRED
      [new FakeCustomerRepository(customerRecord()), "50"], // CLEAR_TO_SERVE
    ];

    for (const [repository, query] of branches) {
      customers = repository;
      settings = new FakeSettingsRepository(version());
      records = new FakeDistributionRecordRepository();
      reminders = new FakeReminderLogRepository();
      await lookupCustomer(deps(), query);
      expect(repository.writes).toBe(0);
      expect(settings.appended).toBe(0);
      expect(records.writes).toBe(0);
      expect(reminders.writes).toBe(0);
    }
  });

  it("carries the surrogate id the serve action records against", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 42 }));

    const result = await lookupCustomer(deps(), "50");

    expect(result.customerId).toBe(42);
  });

  it("has no surrogate id and no record for an unassigned number", async () => {
    const result = await lookupCustomer(deps(), "50");

    expect(result.customerId).toBeNull();
    expect(result.sessionRecord).toBeNull();
  });

  it("reports no record for this session when the customer has none yet", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(earlierRecord("2026-07-16T09:00:00.000Z"));

    const result = await lookupCustomer(deps(), "50");

    expect(result.sessionRecord).toBeNull();
  });

  it("reports a reminder already logged in this session, so the action stays disabled", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ id: 1, certificateValidUntil: "2026-07-01T00:00:00.000Z" }),
    );
    reminders = new FakeReminderLogRepository({
      customerId: 1,
      entry: { sessionId: SESSION_ID, resultingCount: 1 },
    });

    const result = await lookupCustomer(deps(), "50");

    expect(result.reminderLoggedInSession).toBe(true);
  });

  it("reports no reminder when the trail holds only earlier sessions", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ id: 1, certificateValidUntil: "2026-07-01T00:00:00.000Z" }),
    );
    reminders = new FakeReminderLogRepository({
      customerId: 1,
      entry: { sessionId: EARLIER_SESSION_ID, resultingCount: 1 },
    });

    const result = await lookupCustomer(deps(), "50");

    expect(result.reminderLoggedInSession).toBe(false);
  });

  it("refuses the lookup with no session running", async () => {
    // Between afternoons there is nothing to judge a household against: which groups are served and
    // what they already collected are both questions about a session. The screen offers no lookup
    // then, so this is the hand-typed `?nummer=` (US-34, FR-10) — and an unassigned number is
    // refused the same way rather than coming back as a `NOT_FOUND` verdict nobody could act on.
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    sessions = new FakeDistributionSessionRepository(null);

    await expect(lookupCustomer(deps(), "50")).rejects.toBeInstanceOf(NoDistributionSessionRunning);
    await expect(lookupCustomer(deps(), "77")).rejects.toBeInstanceOf(NoDistributionSessionRunning);
    expect(records.writes).toBe(0);
  });

  it("reports no reminder logged for an unassigned number", async () => {
    const result = await lookupCustomer(deps(), "50");

    expect(result.reminderLoggedInSession).toBe(false);
  });

  /**
   * Five afternoons ran between 05-14 and 07-09 and the sixth is the one under way — a session that
   * is still running is never a miss, so a household registered on 05-01 has five behind them.
   */
  it("counts the household's own distributions missed in a row, so staff see the pattern", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ id: 1, registeredOn: "2026-05-01T09:00:00.000Z" }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.consecutiveNoShows).toBe(5);
  });

  it("counts no no-show for a household that collected at the last afternoon held", async () => {
    customers = new FakeCustomerRepository(
      customerRecord({ id: 1, registeredOn: "2026-05-01T09:00:00.000Z" }),
    );
    records = new FakeDistributionRecordRepository(earlierRecord("2026-07-09T09:00:00.000Z"));

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.consecutiveNoShows).toBe(0);
  });

  it("surfaces today's record — its id, time and the amount handed over — when one is already on file", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(
      distributionRecord("2026-07-23T07:30:00.000Z", { id: 7, paidCents: 0 as Cents }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.sessionRecord).toEqual({
      recordId: 7,
      at: new Date("2026-07-23T07:30:00.000Z"),
      paidCents: 0,
      askedCents: 500,
      balanceWithoutRecordCents: 0,
    });
  });

  /**
   * The balance and the amount to pay (US-29.5). The household these tests look up is one grown-up
   * at {@link PRICE_TODAY}, and every earlier hand-out is priced at 5,00 € — so the two figures are
   * never the same number by accident, and a test that summed against the amount asked for instead
   * of the price would show up as a wrong `amountToPayCents` rather than as a coincidence.
   */
  it("states the price as the amount to pay for a settled household", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { id: 1, paidCents: 500 as Cents }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.balanceCents).toBe(0);
    expect(result.customer?.amountToPayCents).toBe(PRICE_TODAY);
  });

  it("adds an open amount to the price", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { id: 1, paidCents: 200 as Cents }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.balanceCents).toBe(-300);
    expect(result.customer?.amountToPayCents).toBe(PRICE_TODAY + 300);
  });

  it("subtracts a credit from the price", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { id: 1, paidCents: 600 as Cents }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.balanceCents).toBe(100);
    expect(result.customer?.amountToPayCents).toBe(PRICE_TODAY - 100);
  });

  it("asks for nothing when the credit exceeds the price", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { id: 1, paidCents: 900 as Cents }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.balanceCents).toBe(400);
    expect(result.customer?.amountToPayCents).toBe(0);
  });

  it("states a settled balance for a household with no hand-outs", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.balanceCents).toBe(0);
    expect(result.customer?.amountToPayCents).toBe(PRICE_TODAY);
  });

  it("states the balance after today's payment once a hand-out is recorded", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(
      distributionRecord("2026-07-23T07:30:00.000Z", { id: 7, paidCents: 200 as Cents }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.balanceCents).toBe(-300);
  });

  it("states what was asked for today's record", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { id: 1, paidCents: 200 as Cents }),
      distributionRecord("2026-07-23T07:30:00.000Z", { id: 7, paidCents: 800 as Cents }),
    );

    const result = await lookupCustomer(deps(), "50");

    // 5,00 € for the week plus the 3,00 € left open a fortnight ago — not the 5,00 € price.
    expect(result.sessionRecord?.askedCents).toBe(800);
    expect(result.sessionRecord?.paidCents).toBe(800);
  });

  it("quotes nothing at a free session but keeps the debt in view", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { id: 1, paidCents: 200 as Cents }),
    );
    const ordinary = await lookupCustomer(deps(), "50");
    sessions = new FakeDistributionSessionRepository(session(["RED", "BLUE"], true));

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.priceCents).toBe(0);
    expect(result.customer?.amountToPayCents).toBe(0);
    expect(result.customer?.balanceCents).toBe(-300);
    expect(result.customer?.eggs).toBe(ordinary.customer?.eggs);
    expect(result.customer?.grownUps).toBe(ordinary.customer?.grownUps);
    expect(result.customer?.children).toBe(ordinary.customer?.children);
  });

  it("states nothing asked of a hand-out already recorded at a free session", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    sessions = new FakeDistributionSessionRepository(session(["RED", "BLUE"], true));
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { id: 1, paidCents: 200 as Cents }),
      distributionRecord("2026-07-23T07:30:00.000Z", {
        id: 7,
        priceCents: 0 as Cents,
        paidCents: 0 as Cents,
        free: true,
      }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.sessionRecord?.askedCents).toBe(0);
    expect(result.customer?.balanceCents).toBe(-300);
  });

  it("states the balance a removal would return to", async () => {
    customers = new FakeCustomerRepository(customerRecord({ id: 1 }));
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { id: 1, paidCents: 200 as Cents }),
      distributionRecord("2026-07-23T07:30:00.000Z", { id: 7, paidCents: 800 as Cents }),
    );

    const result = await lookupCustomer(deps(), "50");

    expect(result.customer?.balanceCents).toBe(0);
    expect(result.sessionRecord?.balanceWithoutRecordCents).toBe(-300);
  });

  describe("the campaign reminder", () => {
    const WEIHNACHTSTUETE = {
      id: 7,
      name: "Weihnachtstüte",
      startedAt: new Date("2026-07-01T09:00:00.000Z"),
    };

    it("the counter shows whether the household has received", async () => {
      customers = new FakeCustomerRepository(
        customerRecord({ id: 1 }),
        customerRecord({ id: 2, customerNumber: 52 }),
      );
      campaignReminders.active = WEIHNACHTSTUETE;
      campaignReminders.ticked.add(2);

      const outstanding = await lookupCustomer(deps(), "50");
      const received = await lookupCustomer(deps(), "52");

      expect(outstanding.campaignReminder).toEqual({
        reminderId: 7,
        name: "Weihnachtstüte",
        received: false,
      });
      expect(received.campaignReminder).toEqual({
        reminderId: 7,
        name: "Weihnachtstüte",
        received: true,
      });
    });

    it("the counter shows no reminder for a number nobody holds", async () => {
      campaignReminders.active = WEIHNACHTSTUETE;

      const result = await lookupCustomer(deps(), "77");

      expect(result.verdict.kind).toBe("NOT_FOUND");
      expect(result.campaignReminder).toBeNull();
    });

    it("the counter shows no reminder for an archived household", async () => {
      customers = new FakeCustomerRepository(customerRecord({ status: "ARCHIVED" }));
      campaignReminders.active = WEIHNACHTSTUETE;

      const result = await lookupCustomer(deps(), "50");

      expect(result.campaignReminder).toBeNull();
    });

    it("the counter shows no reminder while none is on", async () => {
      customers = new FakeCustomerRepository(customerRecord());

      const result = await lookupCustomer(deps(), "50");

      expect(result.campaignReminder).toBeNull();
    });

    it("never turns a household away for not having received", async () => {
      customers = new FakeCustomerRepository(customerRecord());
      campaignReminders.active = WEIHNACHTSTUETE;

      const result = await lookupCustomer(deps(), "50");

      expect(result.campaignReminder?.received).toBe(false);
      expect(result.verdict.kind).toBe("CLEAR_TO_SERVE");
    });
  });
});
