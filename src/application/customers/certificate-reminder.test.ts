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
import { composition } from "@/domain/customer/householdComposition";
import {
  CertificateStillValid,
  CertificateValidUntilInPast,
  CustomerNotFound,
  MissingRequiredField,
  NoDistributionSessionRunning,
  ReminderAlreadyLoggedInSession,
} from "@/domain/errors";
import { createSessionGroups, type DistributionSession } from "@/domain/distribution/session";
import type {
  ArchivedCustomer,
  AuditEntry,
  AuditLog,
  CertificateRepository,
  Clock,
  CustomerRepository,
  DistributionSessionRepository,
  ReminderLogEntry,
  ReminderLogRepository,
} from "../ports";
import { recordReminder } from "./record-reminder";
import { renewCertificate } from "./renew-certificate";

/**
 * Hand-written fakes, synthetic data only. `2026-07-23T09:00:00.000Z` is 11:00 in Berlin; the
 * default certificate lapsed on `2026-06-30`, well before it. A reminder is given at the counter,
 * so every case here runs inside a distribution session (US-34).
 */

const TODAY = "2026-07-23T09:00:00.000Z";
const SESSION_ID = 7;
const LATER_SESSION_ID = 8;
const EXPIRED = "2026-06-30T00:00:00.000Z";
const VALID = "2027-01-31T00:00:00.000Z";

class FakeCustomerRepository implements CustomerRepository {
  readonly holders: RegisteredCustomer[] = [];

  constructor(...holders: RegisteredCustomer[]) {
    this.holders.push(...holders);
  }

  findById(id: number): Promise<RegisteredCustomer | null> {
    return Promise.resolve(this.holders.find((customer) => customer.id === id) ?? null);
  }

  findByCustomerNumber(): Promise<RegisteredCustomer | null> {
    return Promise.resolve(null);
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
    return Promise.resolve([]);
  }

  groupCounts(): Promise<{ red: number; blue: number }> {
    return Promise.resolve({ red: 0, blue: 0 });
  }

  create(customer: NewCustomer): Promise<RegisteredCustomer> {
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
    const index = this.holders.findIndex((customer) => customer.id === id);
    const held = this.holders[index];
    this.holders[index] = {
      ...held,
      details: { ...held.details, ...details, householdMembers: [...household] },
    };
    return Promise.resolve();
  }

  updateNotes(id: number, notes: string): Promise<void> {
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
    return Promise.reject(new Error("a reminder never moves a household to another number"));
  }

  setStatus(id: number, status: CustomerStatus, blockReason: string | null): Promise<void> {
    const index = this.holders.findIndex((customer) => customer.id === id);
    this.holders[index] = { ...this.holders[index], status, blockReason };
    return Promise.resolve();
  }

  archive(id: number, reason: string, archivedAt: Date): Promise<void> {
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

/** Enforces the per-session constraint like the real adapter, and counts writes to prove refusals wrote nothing. */
class FakeReminderLogRepository implements ReminderLogRepository {
  readonly entries: Array<ReminderLogEntry & { customerId: number }> = [];
  writes = 0;

  constructor(...entries: Array<ReminderLogEntry & { customerId: number }>) {
    this.entries.push(...entries);
  }

  findInSession(customerId: number, sessionId: number): Promise<ReminderLogEntry | null> {
    return Promise.resolve(
      this.entries.find((e) => e.customerId === customerId && e.sessionId === sessionId) ?? null,
    );
  }

  listForSession(sessionId: number): Promise<ReadonlyArray<ReminderLogEntry>> {
    return Promise.resolve(this.entries.filter((e) => e.sessionId === sessionId));
  }

  record(customerId: number, entry: ReminderLogEntry): Promise<void> {
    const clash = this.entries.find(
      (e) => e.customerId === customerId && e.sessionId === entry.sessionId,
    );
    if (clash !== undefined) {
      return Promise.reject(new ReminderAlreadyLoggedInSession(customerId, entry.sessionId));
    }
    this.writes += 1;
    this.entries.push({ customerId, ...entry });
    return Promise.resolve();
  }
}

/** The afternoon the reminders below are given at; `null` is the counter between distributions. */
function session(id: number): DistributionSession {
  return {
    id,
    startedAt: new Date(TODAY),
    endedAt: null,
    groups: createSessionGroups(["RED"]),
    free: false,
  };
}

class FakeDistributionSessionRepository implements DistributionSessionRepository {
  constructor(private readonly running: DistributionSession | null) {}

  findRunning(): Promise<DistributionSession | null> {
    return Promise.resolve(this.running);
  }

  lastEnded(): Promise<DistributionSession | null> {
    return Promise.resolve(null);
  }

  listEnded(): Promise<ReadonlyArray<DistributionSession>> {
    return Promise.reject(new Error("counting missed afternoons has a suite of its own"));
  }

  findById(): Promise<DistributionSession | null> {
    return Promise.resolve(this.running);
  }

  start(): Promise<DistributionSession> {
    return Promise.reject(new Error("No use case in this file starts a session"));
  }

  end(): Promise<void> {
    return Promise.reject(new Error("No use case in this file ends a session"));
  }

  discard(): Promise<void> {
    return Promise.reject(new Error("No use case in this file discards a session"));
  }

  reopen(): Promise<void> {
    return Promise.reject(new Error("No use case in this file reopens a session"));
  }
}

/** Applies the adapter's transactional contract: stores the renewal and resets the holder's count to zero. */
class FakeCertificateRepository implements CertificateRepository {
  readonly renewals: Array<{
    customerId: number;
    certificate: { type: string; validUntil: Date };
    recordedAt: Date;
  }> = [];

  constructor(private readonly customers: FakeCustomerRepository) {}

  renew(
    customerId: number,
    certificate: { type: string; validUntil: Date },
    recordedAt: Date,
  ): Promise<void> {
    this.renewals.push({ customerId, certificate, recordedAt });
    const index = this.customers.holders.findIndex((holder) => holder.id === customerId);
    const holder = this.customers.holders[index];
    this.customers.holders[index] = {
      ...holder,
      reminderCount: 0,
      details: { ...holder.details, certificate },
    };
    return Promise.resolve();
  }
}

class FakeAuditLog implements AuditLog {
  readonly entries: AuditEntry[] = [];

  append(entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
    return Promise.resolve();
  }
}

function fakeClock(iso: string): Clock {
  return { now: () => new Date(iso) };
}

interface CustomerOverrides {
  readonly reminderCount?: number;
  readonly validUntil?: string;
}

function customerRecord(overrides: CustomerOverrides = {}): RegisteredCustomer {
  const details: CustomerDetails = {
    firstName: "Mira",
    lastName: "Aalto",
    birthDate: new Date("1985-03-11T00:00:00.000Z"),
    address: { street: "Hauptstraße", houseNumber: "1", zip: "33129", city: "Delbrück" },
    certificate: { type: "Jobcenter", validUntil: new Date(overrides.validUntil ?? EXPIRED) },
    householdMembers: [
      { firstName: "Mira", lastName: "Aalto", birthDate: new Date("1985-03-11T00:00:00.000Z") },
    ],
    notes: "",
  };
  return {
    id: 1,
    customerNumber: 50,
    status: "ACTIVE",
    blockReason: null,
    archiveReason: null,
    archivedAt: null,
    reminderCount: overrides.reminderCount ?? 0,
    card: {
      customerNumber: 50,
      index: 1,
      issuedAt: new Date(TODAY),
      reason: "FIRST_ISSUE",
      countsAtIssue: composition(details.householdMembers, new Date(TODAY)),
      printedAt: null,
    },
    registeredOn: new Date(TODAY),
    noteAttention: false,
    previousCustomerId: null,
    details,
  };
}

describe("recordReminder", () => {
  let customers: FakeCustomerRepository;
  let reminders: FakeReminderLogRepository;
  let audit: FakeAuditLog;
  let sessions: FakeDistributionSessionRepository;

  function deps(today = TODAY) {
    return { customers, reminders, sessions, audit, clock: fakeClock(today) };
  }

  beforeEach(() => {
    customers = new FakeCustomerRepository(customerRecord());
    reminders = new FakeReminderLogRepository();
    sessions = new FakeDistributionSessionRepository(session(SESSION_ID));
    audit = new FakeAuditLog();
  });

  it("logs the first reminder for an expired certificate and returns the new count of one", async () => {
    const count = await recordReminder(deps(), { customerId: 1 });

    expect(count).toBe(1);
    expect(reminders.entries).toEqual([
      { customerId: 1, sessionId: SESSION_ID, resultingCount: 1 },
    ]);
  });

  it("rejects a second reminder in the same session, and writes nothing", async () => {
    reminders = new FakeReminderLogRepository({
      customerId: 1,
      sessionId: SESSION_ID,
      resultingCount: 1,
    });
    customers = new FakeCustomerRepository(customerRecord({ reminderCount: 1 }));

    const error = await recordReminder(deps(), { customerId: 1 }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ReminderAlreadyLoggedInSession);
    expect((error as ReminderAlreadyLoggedInSession).sessionId).toBe(SESSION_ID);
    expect(reminders.writes).toBe(0);
    expect(audit.entries).toHaveLength(0);
  });

  it("logs again at the next session — the second reminder returns a count of two", async () => {
    reminders = new FakeReminderLogRepository({
      customerId: 1,
      sessionId: SESSION_ID,
      resultingCount: 1,
    });
    customers = new FakeCustomerRepository(customerRecord({ reminderCount: 1 }));
    sessions = new FakeDistributionSessionRepository(session(LATER_SESSION_ID));

    const count = await recordReminder(deps(), { customerId: 1 });

    expect(count).toBe(2);
    expect(reminders.entries).toContainEqual({
      customerId: 1,
      sessionId: LATER_SESSION_ID,
      resultingCount: 2,
    });
  });

  it("counts a second distribution on the same day as a second session, not as a repeat", async () => {
    // The afternoon is the unit, never the calendar day (US-34): an extra distribution held hours
    // after the first is a session of its own, and the reminder it gives is a new one.
    reminders = new FakeReminderLogRepository({
      customerId: 1,
      sessionId: SESSION_ID,
      resultingCount: 1,
    });
    customers = new FakeCustomerRepository(customerRecord({ reminderCount: 1 }));
    sessions = new FakeDistributionSessionRepository(session(LATER_SESSION_ID));

    const count = await recordReminder(deps("2026-07-23T16:30:00.000Z"), { customerId: 1 });

    expect(count).toBe(2);
    expect(reminders.entries).toContainEqual({
      customerId: 1,
      sessionId: LATER_SESSION_ID,
      resultingCount: 2,
    });
  });

  it("refuses a reminder with no session running, and writes nothing", async () => {
    sessions = new FakeDistributionSessionRepository(null);

    await expect(recordReminder(deps(), { customerId: 1 })).rejects.toBeInstanceOf(
      NoDistributionSessionRunning,
    );
    expect(reminders.writes).toBe(0);
    expect(audit.entries).toHaveLength(0);
  });

  it("rejects a reminder while the certificate is still valid, and writes nothing", async () => {
    customers = new FakeCustomerRepository(customerRecord({ validUntil: VALID }));

    const error = await recordReminder(deps(), { customerId: 1 }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(CertificateStillValid);
    expect((error as CertificateStillValid).validUntil).toEqual(new Date(VALID));
    expect(reminders.writes).toBe(0);
    expect(audit.entries).toHaveLength(0);
  });

  it("still refuses on the validUntil day itself — the certificate is valid through its last day", async () => {
    customers = new FakeCustomerRepository(customerRecord({ validUntil: TODAY }));

    await expect(recordReminder(deps(), { customerId: 1 })).rejects.toBeInstanceOf(
      CertificateStillValid,
    );
  });

  it("refuses an unknown customer id rather than logging a reminder for nobody", async () => {
    await expect(recordReminder(deps(), { customerId: 404 })).rejects.toBeInstanceOf(
      CustomerNotFound,
    );
    expect(reminders.writes).toBe(0);
  });

  it("writes an audit entry that records the resulting count", async () => {
    await recordReminder(deps(), { customerId: 1 });

    expect(audit.entries).toHaveLength(1);
    expect(audit.entries[0]).toMatchObject({
      what: "customer.reminder.logged",
      changedFields: ["reminderCount"],
      when: new Date(TODAY),
      why: "reminderCount=1",
    });
    expect(audit.entries[0]).not.toHaveProperty("who");
  });
});

describe("renewCertificate", () => {
  let customers: FakeCustomerRepository;
  let certificates: FakeCertificateRepository;
  let audit: FakeAuditLog;

  function deps(today = TODAY) {
    return { customers, certificates, audit, clock: fakeClock(today) };
  }

  beforeEach(() => {
    customers = new FakeCustomerRepository(customerRecord({ reminderCount: 3 }));
    certificates = new FakeCertificateRepository(customers);
    audit = new FakeAuditLog();
  });

  it("records the renewed certificate and resets a reminder count of three to zero", async () => {
    await renewCertificate(deps(), {
      customerId: 1,
      type: "Jobcenter",
      validUntil: new Date(VALID),
    });

    expect(certificates.renewals).toEqual([
      {
        customerId: 1,
        certificate: { type: "Jobcenter", validUntil: new Date(VALID) },
        recordedAt: new Date(TODAY),
      },
    ]);
    expect(customers.holders[0].reminderCount).toBe(0);
  });

  it("accepts a validUntil of today — the certificate is valid through its last day", async () => {
    await renewCertificate(deps(), {
      customerId: 1,
      type: "Sozialamt",
      validUntil: new Date(TODAY),
    });

    expect(certificates.renewals).toHaveLength(1);
  });

  it("rejects a validUntil in the past, and records nothing", async () => {
    const error = await renewCertificate(deps(), {
      customerId: 1,
      type: "Jobcenter",
      validUntil: new Date("2026-07-22T00:00:00.000Z"),
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(CertificateValidUntilInPast);
    expect((error as CertificateValidUntilInPast).validUntil).toEqual(
      new Date("2026-07-22T00:00:00.000Z"),
    );
    expect(certificates.renewals).toHaveLength(0);
    expect(audit.entries).toHaveLength(0);
    expect(customers.holders[0].reminderCount).toBe(3);
  });

  it("rejects a blank certificate type — a renewal without a kind is a data-entry mistake", async () => {
    const error = await renewCertificate(deps(), {
      customerId: 1,
      type: "   ",
      validUntil: new Date(VALID),
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(MissingRequiredField);
    expect((error as MissingRequiredField).field).toBe("certificate.type");
    expect(certificates.renewals).toHaveLength(0);
  });

  it("refuses an unknown customer id rather than renewing a certificate for nobody", async () => {
    await expect(
      renewCertificate(deps(), { customerId: 404, type: "Jobcenter", validUntil: new Date(VALID) }),
    ).rejects.toBeInstanceOf(CustomerNotFound);
    expect(certificates.renewals).toHaveLength(0);
  });

  it("writes an audit entry with no reason required — the changed fields already say it", async () => {
    await renewCertificate(deps(), {
      customerId: 1,
      type: "Jobcenter",
      validUntil: new Date(VALID),
    });

    expect(audit.entries).toHaveLength(1);
    expect(audit.entries[0]).toMatchObject({
      what: "customer.certificate.renewed",
      changedFields: ["certificate.type", "certificate.validUntil", "reminderCount"],
      when: new Date(TODAY),
      why: "",
    });
    expect(audit.entries[0]).not.toHaveProperty("who");
  });
});
