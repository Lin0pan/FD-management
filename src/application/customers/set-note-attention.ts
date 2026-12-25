/**
 * Switch „Bei der Ausgabe beachten" on or off (US-51) — from the record, or at the counter with
 * „Gesehen". It points at the note and changes nothing else: not the note, not serving.
 */

import { CustomerArchived, CustomerNotFound } from "@/domain/errors";
import type { AuditLog, Clock, CustomerRepository } from "../ports";

/** On and off are separate events: „when was the card handed over?" is the question the log answers. */
const NOTE_ATTENTION_ON = "customer.noteAttentionOn";
const NOTE_ATTENTION_OFF = "customer.noteAttentionOff";

/** The note's text stays out of the log, as it does for a note edit (ADR-006). */
const NOTE_ATTENTION_FIELDS = ["noteAttention"] as const;

export interface SetNoteAttentionDeps {
  readonly customers: CustomerRepository;
  readonly audit: AuditLog;
  readonly clock: Clock;
}

export interface SetNoteAttentionInput {
  readonly customerId: number;
  readonly on: boolean;
}

/**
 * Store the mark and write its audit entry. The state it already has writes nothing and logs
 * nothing, so two screens pressing „Gesehen" leave one entry. An empty note is no refusal.
 *
 * @throws {CustomerNotFound} if no customer holds `customerId`.
 * @throws {CustomerArchived} if the customer has left the register.
 */
export async function setNoteAttention(
  deps: SetNoteAttentionDeps,
  { customerId, on }: SetNoteAttentionInput,
): Promise<void> {
  const now = deps.clock.now();

  const customer = await deps.customers.findById(customerId);
  if (customer === null) {
    throw new CustomerNotFound(customerId);
  }
  if (customer.status === "ARCHIVED") {
    throw new CustomerArchived(customerId);
  }
  if (customer.noteAttention === on) {
    return;
  }

  await deps.customers.setNoteAttention(customerId, on);
  await deps.audit.append({
    what: on ? NOTE_ATTENTION_ON : NOTE_ATTENTION_OFF,
    changedFields: [...NOTE_ATTENTION_FIELDS],
    when: now,
    why: "",
  });
}
