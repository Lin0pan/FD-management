"use client";

/**
 * The Datensicherung section on the settings screen: when the last backup was taken, „Jetzt
 * sichern", and — under a heading of its own — putting a backup back. No rules: what may be
 * restored is `checkBackup`'s and `stageRestore`'s.
 */

import { useRouter } from "next/navigation";
import { FolderOpen } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { de } from "@/i18n/de";
import {
  type CheckActionState,
  type CheckedBackup,
  initialCheckActionState,
  type Refused,
  type StageActionState,
  type WaitingRestore,
} from "./backup-state";
import { Notice } from "../notice";

/** The file name the route chose, read off its `Content-Disposition`. */
function fileNameOf(response: Response): string {
  const header = response.headers.get("Content-Disposition") ?? "";
  return /filename="([^"]+)"/.exec(header)?.[1] ?? "fd-backup.db";
}

/**
 * A fetch and a synthetic link rather than a plain form post: the page has to know when the whole
 * file has arrived, to record it then and re-read its date.
 */
function CreateBackup(): React.ReactElement {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download(): Promise<void> {
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch("/einstellungen/datensicherung", { method: "POST" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const fileName = fileNameOf(response);
      // Recorded before the link is clicked, so a register that could not record it hands no file out.
      const received = await fetch("/einstellungen/datensicherung/erhalten", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName }),
      });
      if (!received.ok) {
        throw new Error(`HTTP ${received.status}`);
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Button
        type="button"
        disabled={pending}
        onClick={() => void download()}
        data-testid="backup-create"
      >
        {pending ? de.settings.backup.creating : de.settings.backup.create}
      </Button>
      {failed ? (
        <Notice tone="error" text={de.settings.backup.createFailed} testId="backup-create-error" />
      ) : null}
    </div>
  );
}

const POLL_MS = 1500;
/** The watchdog restarts within seconds; past this, say that it may not be coming back. */
const OVERDUE_MS = 30_000;

type RestartPhase = "waiting" | "overdue" | "restored" | "failed";

/**
 * Wait for a start other than the one that staged the restore, then say whether it swapped the
 * backup in. A failed fetch only means the server is still down, so it is polled again.
 */
function AwaitRestart({
  restartingFrom,
  supervised,
  onSettled,
}: {
  restartingFrom: string;
  supervised: boolean;
  /** The new start has answered; a failed swap is then the page's to show (`WaitingRestoreNotice`). */
  onSettled: () => void;
}): React.ReactElement {
  const words = de.settings.backup;
  const router = useRouter();
  const [phase, setPhase] = useState<RestartPhase>("waiting");

  useEffect(() => {
    const startedAt = performance.now();
    let done = false;
    const timer = setInterval(() => {
      void (async () => {
        try {
          const response = await fetch("/einstellungen/datensicherung/status", {
            cache: "no-store",
          });
          const status = (await response.json()) as { bootId: string; staged: boolean };
          if (!done && status.bootId !== restartingFrom) {
            done = true;
            clearInterval(timer);
            setPhase(status.staged ? "failed" : "restored");
            onSettled();
            router.refresh();
          }
        } catch {
          if (!done && performance.now() - startedAt > OVERDUE_MS) {
            setPhase("overdue");
          }
        }
      })();
    }, POLL_MS);
    return () => {
      done = true;
      clearInterval(timer);
    };
  }, [restartingFrom, router, onSettled]);

  if (phase === "restored") {
    return <Notice tone="success" text={words.restored} testId="backup-restored" />;
  }
  if (phase === "failed") {
    return <Notice tone="error" text={words.restoreFailed} testId="backup-restore-failed" />;
  }
  const waiting = !supervised
    ? words.restartByHand
    : phase === "overdue"
      ? words.restartOverdue
      : words.restarting;
  return (
    <p role="status" data-testid="backup-restarting" className="max-w-prose text-sm">
      {waiting}
    </p>
  );
}

/**
 * A restore staged and not swapped in, shown on every visit until a start swaps it in or it is
 * discarded — with why the last start failed, if it did.
 */
function WaitingRestoreNotice({
  waiting,
  onDiscarded,
}: {
  waiting: WaitingRestore;
  onDiscarded: () => void;
}): React.ReactElement {
  const words = de.settings.backup;
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function discard(): Promise<void> {
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch("/einstellungen/datensicherung/verwerfen", { method: "POST" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      onDiscarded();
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  const failure = waiting.failure;
  return (
    <div className="flex flex-col items-start gap-3">
      <Notice
        tone={failure === null ? "refusal" : "error"}
        text={failure === null ? words.restoreWaiting : words.restoreFailed}
        testId={failure === null ? "backup-restore-waiting" : "backup-restore-failed"}
      >
        {failure === null ? null : <p>{words.restoreFailureReason[failure]}</p>}
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => void discard()}
          data-testid="backup-discard-waiting"
          className="mt-2 w-fit"
        >
          {pending ? words.discardingWaiting : words.discardWaiting}
        </Button>
      </Notice>
      {failed ? (
        <Notice tone="error" text={words.discardWaitingFailed} testId="backup-discard-error" />
      ) : null}
    </div>
  );
}

/** Step 2 of a restore, for the backup step 1 checked: what it holds, and the one-way door. */
function ConfirmRestore({
  checked,
  onCancelled,
  onStaged,
}: {
  checked: CheckedBackup;
  onCancelled: () => void;
  onStaged: (staged: Extract<StageActionState, { status: "staged" }>) => void;
}): React.ReactElement {
  const words = de.settings.backup;
  const [pending, setPending] = useState(false);
  const [refused, setRefused] = useState<Refused | null>(null);

  async function stage(): Promise<void> {
    setPending(true);
    setRefused(null);
    try {
      const response = await fetch("/einstellungen/datensicherung/einspielen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: checked.token }),
      });
      const state = (await response.json()) as StageActionState;
      if (state.status === "staged") {
        onStaged(state);
        return;
      }
      setRefused(state);
    } catch {
      setRefused({ status: "error", message: words.errors.unknown, tier: "error" });
    }
    setPending(false);
  }

  async function cancel(): Promise<void> {
    setPending(true);
    // Whatever the answer, the screen goes back to step 1: an unknown token cannot be staged anyway.
    await fetch("/einstellungen/datensicherung/abbrechen", { method: "POST" }).catch(() => null);
    onCancelled();
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <div role="status" data-testid="backup-check-summary" className="flex flex-col gap-1">
        <p className="text-sm font-medium">{checked.summary}</p>
        {checked.migrationsApplied > 0 ? (
          <p className="text-sm">{words.migrationsApplied(checked.migrationsApplied)}</p>
        ) : null}
      </div>
      {checked.sessionRunning ? (
        <Notice
          tone="refusal"
          text={words.errors.sessionRunning}
          testId="backup-restore-session-running"
        />
      ) : (
        <Alert variant="destructive">
          <AlertDescription data-testid="backup-restore-warning" className="max-w-prose">
            {words.restoreWarning}
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="destructive"
          disabled={pending || checked.sessionRunning}
          onClick={() => void stage()}
          data-testid="backup-restore"
        >
          {pending ? words.staging : words.restoreConfirm(checked.takenOn)}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => void cancel()}
          data-testid="backup-restore-cancel"
        >
          {words.cancel}
        </Button>
      </div>
      {refused === null ? null : (
        <Notice tone={refused.tier} text={refused.message} testId="backup-restore-error" />
      )}
    </div>
  );
}

/**
 * A button of our own in front of a hidden file input: the native one's button is unstyled by the
 * base layer and worded by the browser, so it read as plain text, differently in each engine.
 */
function CheckForm({
  pending,
  error,
  onCheck,
}: {
  pending: boolean;
  error: Extract<CheckActionState, { status: "error" }> | null;
  onCheck: (form: HTMLFormElement) => void;
}): React.ReactElement {
  const words = de.settings.backup;
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onCheck(event.currentTarget);
      }}
      className="flex flex-col items-start gap-3"
    >
      <input
        ref={input}
        name="backup"
        type="file"
        accept=".db"
        hidden
        onChange={(event) => setFileName(event.currentTarget.files?.[0]?.name ?? null)}
        data-testid="backup-restore-file"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => input.current?.click()}
          aria-describedby={fileName === null ? undefined : "backup-file-name"}
          data-testid="backup-choose-file"
        >
          <FolderOpen aria-hidden="true" data-icon="inline-start" />
          {fileName === null ? words.chooseFile : words.chooseOtherFile}
        </Button>
        {fileName === null ? null : (
          <span
            id="backup-file-name"
            data-testid="backup-file-name"
            className="text-sm font-medium break-all"
          >
            {fileName}
          </span>
        )}
      </div>
      <Button
        type="submit"
        variant="outline"
        disabled={pending || fileName === null}
        data-testid="backup-check"
      >
        {pending ? words.checking : words.check}
      </Button>
      {error === null ? null : (
        <Notice tone={error.tier} text={error.message} testId="backup-check-error" />
      )}
    </form>
  );
}

/**
 * „Sicherung einspielen" in two steps: „Prüfen" says what the file holds and writes nothing, and only
 * the button that follows stages it. The file goes to its own route as the raw body rather than
 * through a server action, which would need every action's body limit raised for it.
 */
function RestoreBackup({ waiting }: { waiting: WaitingRestore | null }): React.ReactElement {
  const words = de.settings.backup;
  const [state, setState] = useState<CheckActionState>(initialCheckActionState);
  const [staged, setStaged] = useState<Extract<StageActionState, { status: "staged" }> | null>(
    null,
  );
  const [settled, setSettled] = useState(false);
  const [pending, setPending] = useState(false);
  const onSettled = useCallback(() => setSettled(true), []);

  async function check(form: HTMLFormElement): Promise<void> {
    const file = new FormData(form).get("backup");
    setPending(true);
    try {
      const response = await fetch("/einstellungen/datensicherung/pruefen", {
        method: "POST",
        body: file instanceof File ? file : null,
      });
      setState((await response.json()) as CheckActionState);
    } catch {
      setState({ status: "error", message: words.errors.unknown, tier: "error" });
    } finally {
      setPending(false);
    }
  }

  let body: React.ReactElement;
  // Right after staging the page still holds `waiting` from before; once the new start has answered
  // and the page re-read it, a failed swap is shown with its reason instead.
  if (staged !== null && (waiting === null || !settled)) {
    body = (
      <AwaitRestart
        restartingFrom={staged.restartingFrom}
        supervised={staged.supervised}
        onSettled={onSettled}
      />
    );
  } else if (waiting !== null) {
    body = (
      <WaitingRestoreNotice
        waiting={waiting}
        onDiscarded={() => {
          setStaged(null);
          setSettled(false);
          setState(initialCheckActionState);
        }}
      />
    );
  } else if (state.status === "checked") {
    body = (
      <ConfirmRestore
        checked={state}
        onCancelled={() => setState(initialCheckActionState)}
        onStaged={setStaged}
      />
    );
  } else {
    body = (
      <CheckForm
        pending={pending}
        error={state.status === "error" ? state : null}
        onCheck={(form) => void check(form)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 border-t pt-6">
      <h3 className="text-lg font-semibold">{words.restoreHeading}</h3>
      {body}
    </div>
  );
}

export function BackupPanel({
  lastBackup,
  waiting,
}: {
  lastBackup: string | null;
  waiting: WaitingRestore | null;
}): React.ReactElement {
  const words = de.settings.backup;
  return (
    // No `CardTitle`: the section heading in `page.tsx` names this block (§2, §9).
    <Card>
      <CardContent className="flex flex-col gap-6">
        <span data-testid="backup-last" className="text-sm font-medium">
          {lastBackup === null ? words.noBackupYet : words.lastBackup(lastBackup)}
        </span>
        <CreateBackup />
        <RestoreBackup waiting={waiting} />
      </CardContent>
    </Card>
  );
}
