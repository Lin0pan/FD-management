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
import { composition } from "@/domain/customer/householdComposition";
import type {
  DistributionRecord,
  NewDistributionRecord,
} from "@/domain/distribution/distributionRecord";
import type { Group } from "@/domain/customer/group";
import {
  createSessionGroups,
  type DistributionSession,
  type SessionSummary,
} from "@/domain/distribution/session";
import {
  AlreadyServedInSession,
  CustomerNotFound,
  InvalidPaymentAmount,
  NoDistributionSessionRunning,
  NotClearToServe,
  OverpaymentNotConfirmed,
  PaymentInFreeSession,
} from "@/domain/errors";
import type { Cents } from "@/domain/money";
import { createSettings, type SettingsInput, type SettingsVersion } from "@/domain/policy/settings";
import type {
  ArchivedCustomer,
  AuditEntry,
  AuditLog,
  CampaignReminder,
  CampaignReminderRepository,
  Clock,
  CustomerRepository,
  DistributionRecordRepository,
  DistributionSessionRepository,
  SettingsRepository,
} from "../ports";
import { campaignReminderFor } from "../campaign/campaign-reminder-for";
import { recordAttendance } from "./record-attendance";

/**
 * Hand-written fakes, synthetic data only. Since US-34 the calendar decides nothing at the counter:
 * who may be served follows from the groups the **running session** serves, so a test that wants a
 * household turned away hands the session one group rather than moving the date.
 */

faker.seed(20260723);

const TODAY = "2026-07-23T09:00:00.000Z";
/** The afternoon every hand-out below is recorded at — the counter is never open outside one. */
const SESSION_ID = 7;
/** The afternoon before it, which a household may have collected at without blocking today's. */
const EARLIER_SESSION_ID = 6;
const GROWN_UP = "1985-03-11T00:00:00.000Z";
const CHILD = "2020-06-01T00:00:00.000Z";

class FakeSettingsRepository implements SettingsRepository {
  readonly versions: SettingsVersion[] = [];

  constructor(...versions: SettingsVersion[]) {
    this.versions.push(...versions);
  }

  listVersions(): Promise<SettingsVersion[]> {
    return Promise.resolve([...this.versions]);
  }

  append(version: SettingsVersion): Promise<void> {
    this.versions.push(version);
    return Promise.resolve();
  }
}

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
    return Promise.reject(
      new Error("recording a hand-out never moves a household to another number"),
    );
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

/** Records writes so a test can prove a refusal wrote nothing, and assigns ids on create. */
class FakeDistributionRecordRepository implements DistributionRecordRepository {
  readonly records: DistributionRecord[] = [];
  creates = 0;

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
    this.creates += 1;
    const stored = { ...record, id: this.records.length + 1, free: false };
    this.records.push(stored);
    return Promise.resolve(stored);
  }

  setPayment(recordId: number, paidCents: Cents): Promise<DistributionRecord> {
    const record = this.records.find((r) => r.id === recordId);
    if (record === undefined) throw new Error("test fake: no such record");
    const updated = { ...record, paidCents };
    this.records[this.records.indexOf(record)] = updated;
    return Promise.resolve(updated);
  }

  remove(recordId: number): Promise<void> {
    const index = this.records.findIndex((r) => r.id === recordId);
    this.records.splice(index, 1);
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

interface CustomerOverrides {
  readonly id?: number;
  readonly customerNumber?: number;
  readonly status?: CustomerStatus;
  readonly householdMembers?: ReadonlyArray<HouseholdMemberDetails>;
}

function customerRecord(overrides: CustomerOverrides = {}): RegisteredCustomer {
  const details: CustomerDetails = {
    firstName: "Mira",
    lastName: "Aalto",
    birthDate: new Date(GROWN_UP),
    address: { street: "Hauptstraße", houseNumber: "1", zip: "33129", city: "Delbrück" },
    certificate: { type: "Jobcenter", validUntil: new Date("2027-01-31T00:00:00.000Z") },
    householdMembers: overrides.householdMembers ?? [member(GROWN_UP), member(CHILD)],
    notes: "",
  };
  return {
    id: overrides.id ?? 1,
    // 49 is odd and therefore RED, which is the colour of the week these tests run in (US-31).
    customerNumber: overrides.customerNumber ?? 49,
    status: overrides.status ?? "ACTIVE",
    blockReason: overrides.status === "BLOCKED" ? "gesperrt" : null,
    archiveReason: overrides.status === "ARCHIVED" ? "archiviert" : null,
    archivedAt: overrides.status === "ARCHIVED" ? new Date(TODAY) : null,
    reminderCount: 0,
    card: {
      customerNumber: overrides.customerNumber ?? 49,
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

interface RecordOverrides {
  readonly id?: number;
  readonly priceCents?: Cents;
  readonly paidCents?: Cents;
  readonly sessionId?: number;
}

/**
 * The afternoon under way, serving whichever groups a test names — both unless it says otherwise —
 * and ordinary unless a test asks for a free one (US-47).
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

/** A free afternoon serving both groups (US-47). */
function freeSession(): DistributionSession {
  return session(["RED", "BLUE"], true);
}

/** The session the counter is working in, unless a test hands `null` for "between afternoons". */
class FakeDistributionSessionRepository implements DistributionSessionRepository {
  constructor(private readonly running: DistributionSession | null = session()) {}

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
    return Promise.reject(new Error("Starting a session has a suite of its own"));
  }

  end(): Promise<void> {
    return Promise.reject(new Error("Ending a session has a suite of its own"));
  }

  discard(): Promise<void> {
    return Promise.reject(new Error("Discarding a session has a suite of its own"));
  }

  reopen(): Promise<void> {
    return Promise.reject(new Error("Reopening a session has a suite of its own"));
  }
}

/**
 * A hand-out from an earlier afternoon. Every fixture dated before today belongs to another session —
 * which is what the once-per-session rule reads, the date being carried for the balance alone.
 */
function earlierRecord(date: string, overrides: RecordOverrides = {}): DistributionRecord {
  return existingRecord(date, { sessionId: EARLIER_SESSION_ID, ...overrides });
}

/** A hand-out already on file. Paid in full unless a test says otherwise — the ordinary case. */
function existingRecord(date: string, overrides: RecordOverrides = {}): DistributionRecord {
  const priceCents = overrides.priceCents ?? (300 as Cents);
  return {
    id: overrides.id ?? 99,
    customerId: 1,
    sessionId: overrides.sessionId ?? SESSION_ID,
    date: new Date(date),
    showedUp: true,
    paidCents: overrides.paidCents ?? priceCents,
    priceCents,
    free: false,
  };
}

/**
 * One campaign reminder switched on, whose ticks really are kept — so a serve that ticked the
 * household off would show. Switching on, renaming and off have a suite of their own.
 */
class FakeCampaignReminderRepository implements CampaignReminderRepository {
  readonly ticked = new Set<number>();

  findActive(): Promise<CampaignReminder | null> {
    return Promise.resolve({
      id: 1,
      name: "Weihnachtstüte",
      startedAt: new Date("2026-07-01T09:00:00.000Z"),
    });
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

  setReceived(_reminderId: number, customerId: number, received: boolean): Promise<void> {
    if (received) {
      this.ticked.add(customerId);
    } else {
      this.ticked.delete(customerId);
    }
    return Promise.resolve();
  }
}

describe("recordAttendance", () => {
  let customers: FakeCustomerRepository;
  let records: FakeDistributionRecordRepository;
  let settings: FakeSettingsRepository;
  let sessions: FakeDistributionSessionRepository;
  let audit: FakeAuditLog;

  function deps(today = TODAY) {
    return { customers, records, settings, sessions, audit, clock: fakeClock(today) };
  }

  beforeEach(() => {
    customers = new FakeCustomerRepository(customerRecord());
    records = new FakeDistributionRecordRepository();
    settings = new FakeSettingsRepository(version());
    sessions = new FakeDistributionSessionRepository();
    audit = new FakeAuditLog();
  });

  it("refuses a hand-out with no session running, and writes nothing", async () => {
    // A hand-out belongs to exactly one afternoon (US-34), so outside one there is nothing to
    // record against — and this is asked before every other guard, including the customer's own id.
    sessions = new FakeDistributionSessionRepository(null);

    await expect(recordAttendance(deps(), { customerId: 1 })).rejects.toBeInstanceOf(
      NoDistributionSessionRunning,
    );
    expect(records.records).toHaveLength(0);
    expect(audit.entries).toHaveLength(0);
  });

  it("records the hand-out against the running session", async () => {
    const record = await recordAttendance(deps(), { customerId: 1 });

    expect(record.sessionId).toBe(SESSION_ID);
  });

  it("records the hand-out with showedUp, the payment and the price in force today", async () => {
    const record = await recordAttendance(deps(), { customerId: 1 });

    // One grown-up + one child at 200/100 per head = 300 cents.
    expect(record).toMatchObject({
      customerId: 1,
      showedUp: true,
      paidCents: 300,
      priceCents: 300,
    });
    expect(record.date).toEqual(new Date(TODAY));
    expect(records.records).toHaveLength(1);
  });

  it("records the amount asked for when none is given", async () => {
    // Confirming what the counter asked for is the normal case, so an omitted amount is that
    // figure — the same value the pre-filled field shows the staff member (US-29.7).
    const record = await recordAttendance(deps(), { customerId: 1 });

    expect(record.paidCents).toBe(300);
  });

  it("records a part payment", async () => {
    const record = await recordAttendance(deps(), { customerId: 1, paidCents: 100 as Cents });

    // Below what was asked, and written without a question: the household owes the rest, and the
    // balance carries it to their next hand-out.
    expect(record.paidCents).toBe(100);
    expect(record.priceCents).toBe(300);
  });

  it("records a payment of nothing", async () => {
    const record = await recordAttendance(deps(), { customerId: 1, paidCents: 0 as Cents });

    expect(record.paidCents).toBe(0);
  });

  it("refuses a negative amount, which the form cannot type but a caller could pass", async () => {
    // `parseEuros` never produces one, so this guard is about every *other* caller (FR-8). It earns
    // its place because the balance is derived: a negative amount written here has no stored figure
    // to be corrected against and is carried by every later reading of this household's balance.
    const error = await recordAttendance(deps(), {
      customerId: 1,
      paidCents: -100 as Cents,
    }).catch((e) => e);

    expect(error).toBeInstanceOf(InvalidPaymentAmount);
    expect(records.creates).toBe(0);
    expect(audit.entries).toHaveLength(0);
  });

  it("refuses a fraction of a cent rather than rounding it", async () => {
    const error = await recordAttendance(deps(), {
      customerId: 1,
      paidCents: 12.5 as Cents,
    }).catch((e) => e);

    expect(error).toBeInstanceOf(InvalidPaymentAmount);
    expect(records.creates).toBe(0);
  });

  it("refuses a bad amount even when the overpayment was confirmed", async () => {
    // The two guards are independent: confirming a credit says nothing about whether the number is
    // an amount of money at all, so the confirmation must not carry a negative past the first guard.
    const error = await recordAttendance(deps(), {
      customerId: 1,
      paidCents: -100 as Cents,
      overpaymentConfirmed: true,
    }).catch((e) => e);

    expect(error).toBeInstanceOf(InvalidPaymentAmount);
    expect(records.creates).toBe(0);
  });

  it("refuses an unconfirmed payment above the amount asked", async () => {
    const error = await recordAttendance(deps(), {
      customerId: 1,
      paidCents: 400 as Cents,
    }).catch((e) => e);

    expect(error).toBeInstanceOf(OverpaymentNotConfirmed);
    expect(error).toMatchObject({ paidCents: 400, amountToPayCents: 300 });
    expect(records.creates).toBe(0);
    expect(audit.entries).toHaveLength(0);
  });

  it("records a confirmed payment above the amount asked", async () => {
    const record = await recordAttendance(deps(), {
      customerId: 1,
      paidCents: 400 as Cents,
      overpaymentConfirmed: true,
    });

    // The 100 cents over become the household's credit; nothing is stored but the amount itself.
    expect(record.paidCents).toBe(400);
  });

  it("asks for the price plus an old debt", async () => {
    // A fortnight ago the household was asked for 300 and handed over 100, so they owe 200.
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { paidCents: 100 as Cents }),
    );

    const record = await recordAttendance(deps(), { customerId: 1 });

    expect(record.paidCents).toBe(500);
    expect(record.priceCents).toBe(300);
  });

  it("asks for nothing when the credit covers the price", async () => {
    // They handed over 800 against a 300 price a fortnight ago, so 500 stands to them.
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { paidCents: 800 as Cents }),
    );

    const record = await recordAttendance(deps(), { customerId: 1 });

    // Nothing to collect, and the week is still charged: the credit shrinks by the price to 200.
    expect(record.paidCents).toBe(0);
    expect(record.priceCents).toBe(300);
  });

  it("asks for a capped price plus an uncapped debt", async () => {
    // The Maximalpreis caps what a week of food costs the household — 250 rather than 300 — and
    // does not cap what they are asked for, so the 100 they still owe is added on top of the cap.
    settings = new FakeSettingsRepository(version({ priceCap: 250 }));
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", {
        priceCents: 250 as Cents,
        paidCents: 150 as Cents,
      }),
    );

    const record = await recordAttendance(deps(), { customerId: 1 });

    expect(record.priceCents).toBe(250);
    expect(record.paidCents).toBe(350);
  });

  it("records a free hand-out at nothing, whatever the settings say", async () => {
    // The settings would ask 300 of this household; a free session stores no price and no payment.
    sessions = new FakeDistributionSessionRepository(freeSession());

    const record = await recordAttendance(deps(), { customerId: 1 });

    expect(record).toMatchObject({ showedUp: true, priceCents: 0, paidCents: 0 });
    expect(records.records).toHaveLength(1);
  });

  it("asks nothing at a free session even of a household in debt", async () => {
    // They owe 200 from a fortnight ago. An ordinary afternoon would ask 500; a free one asks
    // nothing, and the debt waits for the next ordinary afternoon.
    sessions = new FakeDistributionSessionRepository(freeSession());
    records = new FakeDistributionRecordRepository(
      earlierRecord("2026-07-09T09:00:00.000Z", { paidCents: 100 as Cents }),
    );

    const record = await recordAttendance(deps(), { customerId: 1 });

    expect(record).toMatchObject({ priceCents: 0, paidCents: 0 });
  });

  it("records an explicit payment of nothing at a free session", async () => {
    sessions = new FakeDistributionSessionRepository(freeSession());

    const record = await recordAttendance(deps(), { customerId: 1, paidCents: 0 as Cents });

    expect(record.paidCents).toBe(0);
  });

  it("refuses a payment at a free session, and writes nothing", async () => {
    sessions = new FakeDistributionSessionRepository(freeSession());

    const error = await recordAttendance(deps(), {
      customerId: 1,
      paidCents: 300 as Cents,
    }).catch((e) => e);

    expect(error).toBeInstanceOf(PaymentInFreeSession);
    expect(error).toMatchObject({ paidCents: 300 });
    expect(records.creates).toBe(0);
    expect(audit.entries).toHaveLength(0);
  });

  it("refuses a payment at a free session even when an overpayment was confirmed", async () => {
    // A confirmation answers „is this credit meant?", which a session taking no money never asks.
    sessions = new FakeDistributionSessionRepository(freeSession());

    const error = await recordAttendance(deps(), {
      customerId: 1,
      paidCents: 400 as Cents,
      overpaymentConfirmed: true,
    }).catch((e) => e);

    expect(error).toBeInstanceOf(PaymentInFreeSession);
    expect(records.creates).toBe(0);
  });

  it("refuses a blocked household at a free session before it looks at the amount", async () => {
    // The payment guard stays last: a free afternoon changes the money, not who may be served.
    sessions = new FakeDistributionSessionRepository(freeSession());
    customers = new FakeCustomerRepository(customerRecord({ status: "BLOCKED" }));

    const error = await recordAttendance(deps(), {
      customerId: 1,
      paidCents: 300 as Cents,
    }).catch((e) => e);

    expect(error).toBeInstanceOf(NotClearToServe);
    expect(records.creates).toBe(0);
  });

  it("writes an audit entry with no actor for the recorded hand-out", async () => {
    await recordAttendance(deps(), { customerId: 1 });

    expect(audit.entries).toHaveLength(1);
    expect(audit.entries[0]).toMatchObject({
      what: "distribution.recorded",
      changedFields: ["showedUp", "paidCents", "priceCents"],
      why: "",
      when: new Date(TODAY),
    });
    expect(audit.entries[0]).not.toHaveProperty("who");
  });

  it("refuses an unknown customer id rather than writing a record for nobody", async () => {
    await expect(recordAttendance(deps(), { customerId: 404 })).rejects.toBeInstanceOf(
      CustomerNotFound,
    );
    expect(records.creates).toBe(0);
  });

  it("refuses to record for an archived customer, and writes nothing", async () => {
    customers = new FakeCustomerRepository(customerRecord({ status: "ARCHIVED" }));

    const error = await recordAttendance(deps(), { customerId: 1 }).catch((e) => e);

    expect(error).toBeInstanceOf(NotClearToServe);
    expect((error as NotClearToServe).verdict.kind).toBe("ARCHIVED");
    expect(records.creates).toBe(0);
    expect(audit.entries).toHaveLength(0);
  });

  it("refuses to record for a blocked customer, independently of the UI", async () => {
    customers = new FakeCustomerRepository(customerRecord({ status: "BLOCKED" }));

    const error = await recordAttendance(deps(), { customerId: 1 }).catch((e) => e);

    expect(error).toBeInstanceOf(NotClearToServe);
    expect((error as NotClearToServe).verdict.kind).toBe("BLOCKED");
    expect(records.creates).toBe(0);
  });

  it("serves a BLUE household at a session serving both groups", async () => {
    // A merged afternoon is the whole reason the session states its groups: 50 is even and therefore
    // BLUE, and the default session here serves RED and BLUE together.
    customers = new FakeCustomerRepository(customerRecord({ customerNumber: 50 }));

    const record = await recordAttendance(deps(), { customerId: 1 });

    expect(record.sessionId).toBe(SESSION_ID);
  });

  it("turns a RED household away from a BLUE session", async () => {
    // 49 is odd and therefore RED. Nothing about the calendar was touched — the session's own groups
    // are what the verdict is asked about (US-34, FR-12).
    sessions = new FakeDistributionSessionRepository(session(["BLUE"]));

    const error = await recordAttendance(deps(), { customerId: 1 }).catch((e) => e);

    expect(error).toBeInstanceOf(NotClearToServe);
    expect((error as NotClearToServe).verdict.kind).toBe("WRONG_GROUP");
    expect(records.creates).toBe(0);
  });

  it("rejects a second hand-out in the same session with AlreadyServedInSession and writes nothing", async () => {
    records = new FakeDistributionRecordRepository(existingRecord("2026-07-23T08:00:00.000Z"));

    const error = await recordAttendance(deps(), { customerId: 1 }).catch((e) => e);

    expect(error).toBeInstanceOf(AlreadyServedInSession);
    expect((error as AlreadyServedInSession).sessionId).toBe(SESSION_ID);
    expect(records.creates).toBe(0);
    expect(audit.entries).toHaveLength(0);
  });

  it("names the session's write, not the verdict, when a served household is offered a second hand-out", async () => {
    // The guard order is the rule under test: the verdict is asked about eligibility alone, so a
    // duplicate hand-out must keep saying `AlreadyServedInSession` and never become a verdict refusal.
    records = new FakeDistributionRecordRepository(existingRecord("2026-07-23T08:00:00.000Z"));

    const error = await recordAttendance(deps(), { customerId: 1 }).catch((e) => e);

    expect(error).toBeInstanceOf(AlreadyServedInSession);
    expect(error).not.toBeInstanceOf(NotClearToServe);
    expect((error as AlreadyServedInSession).code).toBe("AlreadyServedInSession");
  });

  it("allows a household served yesterday to collect at today's session", async () => {
    // Yesterday's hand-out belongs to yesterday's afternoon, and the rule reads the session and not
    // the calendar — so an extra distribution the day after a cancelled one serves them (US-34).
    records = new FakeDistributionRecordRepository(earlierRecord("2026-07-22T15:00:00.000Z"));

    const record = await recordAttendance(deps(), { customerId: 1 });

    expect(record.sessionId).toBe(SESSION_ID);
    expect(records.records).toHaveLength(2);
  });

  it("serving a household does not tick it off", async () => {
    // Handed the reminder's store and still blind to it: the checkbox is DF's to tick (US-40, D4).
    const campaignReminders = new FakeCampaignReminderRepository();

    const servingDeps = { ...deps(), campaignReminders };
    await recordAttendance(servingDeps, { customerId: 1 });

    const checkbox = await campaignReminderFor({ campaignReminders, customers }, 1);
    expect(checkbox?.received).toBe(false);
  });
});
