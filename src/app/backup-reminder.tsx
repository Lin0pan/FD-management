/**
 * „Noch keine Sicherung." / „Letzte Sicherung vor 9 Tagen, seitdem 1 Ausgabe." — on the start page
 * and beside the ended afternoon on /ausgabe, one component so the two places cannot drift
 * (US-48.8).
 *
 * Amber and no glyph: it is standing state, not an answer to a button, and `TriangleAlert` means
 * „refused" (`ui_styling_guide.md` §12). The words carry the meaning on their own.
 */

import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { BackupReminder } from "@/domain/backup/reminder";
import { de } from "@/i18n/de";
import { cn } from "@/lib/utils";
import { REFUSAL_ACCENT } from "./accents";

export function BackupReminderNotice({
  reminder,
}: {
  reminder: BackupReminder;
}): React.ReactElement | null {
  if (reminder.kind === "UP_TO_DATE") {
    return null;
  }
  return (
    // The link beside the description rather than in it: `AlertDescription` underlines every `<a>`.
    <Alert
      role="status"
      data-testid="backup-reminder"
      className={cn(REFUSAL_ACCENT, "flex flex-wrap items-center gap-x-4 gap-y-2")}
    >
      <AlertDescription data-testid="backup-reminder-text" className="text-current">
        {de.settings.backup.reminder(reminder)}
      </AlertDescription>
      <Button asChild size="sm">
        <Link href="/einstellungen#datensicherung" data-testid="backup-reminder-link">
          {de.settings.backup.create}
        </Link>
      </Button>
    </Alert>
  );
}
