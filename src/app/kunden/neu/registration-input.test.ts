import { describe, expect, it } from "vitest";
import {
  CardIndexNotChoosable,
  CardIndexTaken,
  CardNumberTaken,
  CustomerNotFound,
} from "@/domain/errors";
import { de } from "@/i18n/de";
import {
  customerErrorField,
  customerErrorMessage,
  fieldRefusals,
  registrationForm,
  registrationValues,
} from "./registration-input";

/**
 * The sentences the two lost card races come back as. Proved here rather than in the e2e suite
 * because they cannot be provoked from a browser at all — both are two transactions colliding on a
 * unique index. What a test *can* hold is the mapping.
 *
 * Only the two card arms: the rest of `customerErrorMessage` translates rules a staff member can
 * break by typing, and those are read on the screens that raise them.
 */
describe("customerErrorMessage", () => {
  it("names the card a lost slot race spent, as staff read it off the card", () => {
    expect(customerErrorMessage(new CardNumberTaken(50, 3))).toContain("50k3");
  });

  it("names no number at all when the index was taken on the record", () => {
    const message = customerErrorMessage(new CardIndexTaken(7, 3));

    // No digit, rather than "not the id" and "not a card number" in turn: the arm returns a
    // constant, so the whole class can be asserted, and forbidding only the two values this error
    // happens to carry would pass a sentence that leaked the other one.
    expect(message).not.toBeNull();
    expect(message).not.toMatch(/\d/);
  });

  it("names the refused card and the range that is possible", () => {
    expect(customerErrorMessage(new CardIndexNotChoosable(33, 100, 1, 99))).toBe(
      "Kartennummer 33k100 ist nicht möglich. Möglich ist 33k1 bis 33k99.",
    );
  });

  it("names a single card where only one is possible", () => {
    expect(customerErrorMessage(new CardIndexNotChoosable(33, 4, 104, 104))).toBe(
      "Kartennummer 33k4 ist nicht möglich. Möglich ist nur 33k104.",
    );
  });

  it("still answers null for an error it has no words for", () => {
    expect(customerErrorMessage(new CustomerNotFound(4))).toBeNull();
  });
});

describe("the card index on the form", () => {
  /** What the schema says about `cardIndex`, whatever it says about the fields left out here. */
  function read(typed: string): { problem: string | undefined } {
    const formData = new FormData();
    formData.set("cardIndex", typed);
    const parsed = registrationForm.safeParse(registrationValues(formData));
    const fields = parsed.success ? [] : (fieldRefusals(parsed.error).fields ?? []);
    return { problem: fields.find((field) => field.path === "cardIndex")?.problem };
  }

  it("is a required field", () => {
    expect(read(" ").problem).toBe(de.customers.errors.fieldRequired);
  });

  it.each(["k4", "33k4", "4,5", "-1"])("refuses %s, asking for the number after the k", (typed) => {
    expect(read(typed).problem).toBe("Bitte nur die Zahl nach dem k eingeben.");
  });

  it("takes a number, with spaces around it or not", () => {
    expect(read(" 4 ").problem).toBeUndefined();
    expect(registrationForm.shape.cardIndex.parse(" 4 ")).toBe(4);
  });

  it("is the field marked when the domain refuses the index", () => {
    expect(customerErrorField(new CardIndexNotChoosable(33, 100, 1, 99))?.path).toBe("cardIndex");
  });
});
