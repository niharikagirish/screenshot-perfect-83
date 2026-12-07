import { Link } from "@tanstack/react-router";
import { CircleCheck, DatabaseBackup, HardDriveDownload, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { RecoveryResult, UsePreferenceCards } from "@/hooks/use-preference-cards";
import { searchForView } from "@/lib/app-navigation";
import type { StorageCorruptionReason } from "@/lib/preference-storage";
import { cn } from "@/lib/utils";

import { ScreenHeading } from "../screen-heading";
import { actionClass, surfaceClass } from "../styles";

const CORRUPTION_EXPLANATIONS: Record<StorageCorruptionReason, string> = {
  invalid_json: "The saved data in this browser is damaged and can't be read.",
  invalid_shape: "The saved data doesn't look like Preference Cards, so it can't be shown safely.",
  unsupported_version:
    "The saved data was made by a different version of this prototype, so it can't be read here.",
};

function StatusIcon({
  tone,
  children,
}: {
  tone: "danger" | "neutral" | "ok";
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-14 items-center justify-center rounded-2xl [&_svg]:size-6",
        tone === "danger" && "bg-destructive/10 text-destructive",
        tone === "neutral" && "bg-secondary text-muted-foreground",
        tone === "ok" && "bg-accent text-accent-foreground",
      )}
    >
      {children}
    </span>
  );
}

type RecoveryFailure = Extract<RecoveryResult, { status: "failed" }>;

const FAILURE_MESSAGES: Record<RecoveryFailure["reason"], string> = {
  backup_failed: "We couldn't make a backup, so nothing was changed.",
  write_failed:
    "A backup was made, but a fresh list couldn't be started. Your original data is unchanged.",
  storage_error:
    "This browser stopped letting the prototype read its saved data, so nothing was changed.",
  no_browser: "Saved data isn't available here, so nothing was changed.",
};

const OUTCOME_ANNOUNCEMENTS: Record<RecoveryResult["status"], string> = {
  reset: "Done. Your old data was backed up and your card list is now empty.",
  not_needed: "Your saved data is readable again. No reset was needed.",
  failed: "That didn't work. Nothing was reset.",
};

/** Not a live region: the outcome is announced by the screen's persistent status region. */
function ResetFailure({ result }: { result: RecoveryFailure }) {
  return (
    <div className="rounded-2xl border border-destructive/40 bg-card p-4 text-sm">
      <p className="font-semibold text-destructive">That didn't work</p>
      <p className="mt-1 leading-relaxed text-muted-foreground">
        {FAILURE_MESSAGES[result.reason]}
      </p>
    </div>
  );
}

/**
 * Shown after a confirmed recovery. The dialog's trigger no longer exists, so focus is
 * moved to this screen's heading instead of being lost to the page body.
 */
function RecoveryOutcome({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("[data-screen-heading]")?.focus();
  }, []);
  return (
    <div ref={ref} className="space-y-6">
      {children}
    </div>
  );
}

/**
 * Explains a storage problem and offers the only recovery action: a customer-confirmed
 * backup and reset. Nothing is changed without that confirmation.
 */
export function StorageRecoveryScreen({ cards }: { cards: UsePreferenceCards }) {
  const [result, setResult] = useState<RecoveryResult | null>(null);

  return (
    <>
      {/* Present before any result, so screen readers announce the outcome when it changes. */}
      <p role="status" aria-live="polite" className="sr-only">
        {result !== null ? OUTCOME_ANNOUNCEMENTS[result.status] : ""}
      </p>
      <RecoveryContent cards={cards} result={result} onResult={setResult} />
    </>
  );
}

function RecoveryContent({
  cards,
  result,
  onResult,
}: {
  cards: UsePreferenceCards;
  result: RecoveryResult | null;
  onResult: (result: RecoveryResult) => void;
}) {
  const { state, recoverCorruptedStorage } = cards;

  if (result?.status === "reset") {
    return (
      <RecoveryOutcome>
        <StatusIcon tone="ok">
          <CircleCheck />
        </StatusIcon>
        <div>
          <ScreenHeading>You're starting fresh</ScreenHeading>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
            {result.backupKey !== null
              ? "Your old data was copied to a backup in this browser before the list was cleared."
              : "There was no old data to back up. Your list is now empty."}
          </p>
        </div>
        {result.backupKey !== null ? (
          <div className={cn(surfaceClass, "p-4")}>
            <p className="text-sm font-semibold">Backup name</p>
            <p className="mt-1 font-mono text-sm break-all text-muted-foreground">
              {result.backupKey}
            </p>
          </div>
        ) : null}
        <Link to="/" search={searchForView("cards")} className={cn(actionClass.primary, "w-full")}>
          Go to your cards
        </Link>
      </RecoveryOutcome>
    );
  }

  if (result?.status === "not_needed") {
    return (
      <RecoveryOutcome>
        <StatusIcon tone="ok">
          <CircleCheck />
        </StatusIcon>
        <div>
          <ScreenHeading>Your saved data is readable again</ScreenHeading>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
            No reset was needed, and nothing was backed up or cleared. It may have been fixed in
            another tab.
          </p>
        </div>
        <Link to="/" search={searchForView("cards")} className={cn(actionClass.primary, "w-full")}>
          View your cards
        </Link>
      </RecoveryOutcome>
    );
  }

  if (state.status === "loading") {
    return (
      <div aria-busy="true" className="space-y-4">
        <span className="sr-only">Checking your saved data…</span>
        <Skeleton className="size-14 rounded-2xl" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-full" />
      </div>
    );
  }

  if (state.status === "unavailable") {
    return (
      <div className="space-y-6">
        <StatusIcon tone="neutral">
          <HardDriveDownload />
        </StatusIcon>
        <div>
          <ScreenHeading>Saving isn't available in this browser</ScreenHeading>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
            This browser isn't letting the prototype store anything. This can happen in some private
            browsing modes or when storage is turned off.
          </p>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground">
            You can still look around, but cards can't be saved on this device. Nothing is ever
            stored anywhere else.
          </p>
        </div>
        <Link to="/" search={searchForView("home")} className={cn(actionClass.secondary, "w-full")}>
          Back to home
        </Link>
      </div>
    );
  }

  if (state.status === "ready") {
    return (
      <div className="space-y-6">
        <StatusIcon tone="ok">
          <CircleCheck />
        </StatusIcon>
        <div>
          <ScreenHeading>Your saved data is fine</ScreenHeading>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
            Your saved cards can be read. There's nothing to fix.
          </p>
        </div>
        <Link
          to="/"
          search={searchForView("cards")}
          className={cn(actionClass.secondary, "w-full")}
        >
          View your cards
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <StatusIcon tone="danger">
        <TriangleAlert />
      </StatusIcon>
      <div>
        <ScreenHeading>We couldn't read your saved cards</ScreenHeading>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
          {CORRUPTION_EXPLANATIONS[state.reason]}
        </p>
      </div>

      <div className={cn(surfaceClass, "space-y-3 p-5 text-[0.9375rem] leading-relaxed")}>
        <p>
          <span className="font-semibold">Nothing has been deleted.</span>{" "}
          <span className="text-muted-foreground">
            You can leave it as it is, but new cards can't be saved until it's fixed.
          </span>
        </p>
        <p className="text-muted-foreground">
          Starting fresh copies the unreadable data to a backup in this browser first, then gives
          you an empty list. Sample cards won't be added back.
        </p>
      </div>

      {result?.status === "failed" ? <ResetFailure result={result} /> : null}

      <div className="flex flex-col gap-3">
        <AlertDialog>
          <AlertDialogTrigger className={cn(actionClass.primary, "w-full")}>
            <DatabaseBackup aria-hidden="true" />
            Back up and start fresh
          </AlertDialogTrigger>
          <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Back up and start fresh?</AlertDialogTitle>
              <AlertDialogDescription>
                The unreadable data will be copied to a backup in this browser, then your card list
                will be emptied. If the backup can't be made, nothing changes.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel className={cn(actionClass.secondary, "mt-0")}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                className={actionClass.primary}
                onClick={() => onResult(recoverCorruptedStorage())}
              >
                Back up and start fresh
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Link to="/" search={searchForView("home")} className={cn(actionClass.secondary, "w-full")}>
          Leave it for now
        </Link>
      </div>
    </div>
  );
}
