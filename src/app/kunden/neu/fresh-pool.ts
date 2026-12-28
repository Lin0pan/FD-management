/**
 * The one recovery a refused registration can offer by itself: a re-reading of the free numbers
 * after somebody else won the race for the one that was chosen (US-24), or after the chosen card
 * index turned out not to be on offer, which is what a suggestion gone stale looks like (US-55).
 *
 * Without it the form goes on offering a number that provably cannot be saved, and the staff
 * member's obvious next move — picking it again — fails identically. Every *other* refusal hands on
 * the pool it was given: a second query per blank birthdate would be noise, but dropping a re-read
 * pool would bring the page's stale one back.
 *
 * It lives beside the two actions rather than inside either because both registration screens save
 * the same form and both can lose the same race. It is not a `"use server"` module: exporting this
 * from one would publish it as a callable endpoint, and it is a helper, not an action.
 */

import {
  proposeRegistration,
  type ProposeRegistrationDeps,
} from "@/application/customers/propose-registration";
import { CardIndexNotChoosable, CustomerNumberTaken } from "@/domain/errors";
import type { RegisterCustomerState } from "./register-customer-state";

/** A pool as a patch to spread into the error state, absent where nothing was ever re-read. */
type PoolPatch = Pick<RegisterCustomerState, "freeSlots">;

/** The pool an earlier refusal re-read, for one that has no reason to read it again. */
export function keptPool({ freeSlots }: RegisterCustomerState): PoolPatch {
  return freeSlots === undefined ? {} : { freeSlots };
}

/**
 * The `freeSlots` a refusal should carry back, as a patch to spread into the error state: the
 * register as it stands now if `error` is one of the two above, and {@link keptPool} otherwise.
 *
 * A patch rather than a `ReadonlyArray<FreeSlot> | undefined` so the field stays *absent* on the
 * refusals before any re-read, which is what `RegisterCustomerState` documents and what lets the
 * form tell "no fresh pool" from "an empty one".
 */
export async function freshPoolAfterRefusal(
  deps: ProposeRegistrationDeps,
  error: unknown,
  previous: RegisterCustomerState,
): Promise<PoolPatch> {
  if (!(error instanceof CustomerNumberTaken || error instanceof CardIndexNotChoosable)) {
    return keptPool(previous);
  }
  const proposal = await proposeRegistration(deps);
  return { freeSlots: proposal.freeSlots };
}
