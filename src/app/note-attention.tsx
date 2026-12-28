"use client";

/**
 * „Bei der Ausgabe beachten“ (US-51): the switch beside the note, the counter's banner and the
 * mark in the lists and the record (US-54). One file, so the three cannot drift apart in glyph or
 * tint (`ui_styling_guide.md` §12). Nothing here blocks serving — the banner is a pointer to the note, not a verdict.
 */

import { useActionState, useEffect, useId, useOptimistic, useState } from "react";
import { MessageSquareWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { de } from "@/i18n/de";
import { cn } from "@/lib/utils";
import { NOTE_ATTENTION_ACCENT } from "./accents";
import { setNoteAttentionAction } from "./kunden/[id]/actions";
import { initialRecordFormState } from "./kunden/[id]/record-state";
import { Notice } from "./notice";
import { useNoticeSlot } from "./notice-board";

/** The switch, saved on change like the campaign box (`campaign-reminder-field.tsx`). */
export function NoteAttentionField({
  customerId,
  on,
}: {
  customerId: number;
  /** As stored. A refused change falls back to it, since nothing was revalidated. */
  on: boolean;
}): React.ReactElement {
  const [state, formAction, pending] = useActionState(
    setNoteAttentionAction,
    initialRecordFormState,
  );
  const [shown, setShown] = useOptimistic(on);
  const fieldId = useId();
  // Only a refusal claims the board: the box is the receipt.
  const showing = useNoticeSlot("note-attention", state.status === "error" ? state : null);

  const save = (formData: FormData): void => {
    setShown(formData.has("noteAttention"));
    formAction(formData);
  };

  return (
    <form action={save} data-testid="note-attention" className="flex flex-col gap-2">
      <input type="hidden" name="customerId" value={customerId} />
      <div className="flex h-9 items-center gap-2.5">
        <input
          id={fieldId}
          type="checkbox"
          name="noteAttention"
          data-testid="note-attention-switch"
          checked={shown}
          disabled={pending}
          // React resets the form after its action, restoring `defaultChecked`
          // (`card-printed-field.tsx`): kept equal to what is shown, the reset changes nothing.
          ref={(node) => {
            if (node !== null) {
              node.defaultChecked = shown;
            }
          }}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
          className="size-5 accent-primary"
        />
        <label htmlFor={fieldId} className="text-sm font-medium">
          {de.customers.record.noteAttention}
        </label>
      </div>
      {showing && state.status === "error" ? (
        <Notice tone={state.tier} text={state.message} testId="note-attention-error" />
      ) : null}
    </form>
  );
}

/**
 * The counter's banner, first in the mask while the mark is on. „Gesehen“ switches it off; the
 * banner leaves at once and the server's re-render takes the switch below with it.
 */
export function NoteAttentionBanner({
  customerId,
  returnFocusTo,
}: {
  customerId: number;
  /** The field focus goes back to once the banner — and its button with it — is gone. */
  returnFocusTo: string;
}): React.ReactElement {
  const [state, formAction, pending] = useActionState(
    setNoteAttentionAction,
    initialRecordFormState,
  );
  const [standing, setStanding] = useOptimistic(true);
  const showing = useNoticeSlot("note-attention-seen", state.status === "error" ? state : null);
  const words = de.distribution.counter.noteAttention;
  // A live region is announced when its text changes, not when it arrives already filled — so it
  // mounts empty and takes the heading a moment later.
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setAnnouncement(words.heading), 100);
    return () => clearTimeout(timer);
  }, [words.heading]);

  const seen = (formData: FormData): void => {
    setStanding(false);
    formAction(formData);
    // The pressed button leaves with the banner; without this, focus falls to the page body.
    const field = document.getElementById(returnFocusTo);
    if (field instanceof HTMLInputElement) {
      field.focus();
      field.select();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <p role="status" data-testid="note-attention-announcement" className="sr-only">
        {standing ? announcement : ""}
      </p>
      {standing ? (
        <form
          action={seen}
          data-testid="note-attention-banner"
          className={cn(
            "flex items-center gap-2.5 rounded-lg border py-1.5 pr-1.5 pl-4",
            NOTE_ATTENTION_ACCENT,
          )}
        >
          <input type="hidden" name="customerId" value={customerId} />
          <MessageSquareWarning aria-hidden="true" className="size-5 shrink-0" />
          <p className="flex-1 text-base font-semibold">{words.heading}</p>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={pending}
            data-testid="note-attention-seen"
          >
            {words.seen}
          </Button>
        </form>
      ) : null}
      {showing && state.status === "error" ? (
        <Notice tone={state.tier} text={state.message} testId="note-attention-seen-error" />
      ) : null}
    </div>
  );
}

/** The mark beside a name or the note's heading: the glyph in place of the words, kept as its name. */
export function NoteAttentionMark({
  customerNumber,
}: {
  customerNumber: number;
}): React.ReactElement {
  return (
    <span
      role="img"
      aria-label={de.distribution.counter.noteAttention.heading}
      title={de.distribution.counter.noteAttention.heading}
      data-testid={`note-attention-mark-${customerNumber}`}
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-md border",
        NOTE_ATTENTION_ACCENT,
      )}
    >
      <MessageSquareWarning aria-hidden="true" className="size-4" />
    </span>
  );
}
