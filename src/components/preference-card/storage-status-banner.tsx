import { Link } from "@tanstack/react-router";
import { ChevronRight, HardDriveDownload, TriangleAlert } from "lucide-react";

import type { PreferenceCardsState } from "@/hooks/use-preference-cards";
import { searchForView } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { focusRingClass } from "./styles";

/**
 * Shown on Home and Your cards when saved cards cannot be used: unreadable (corrupted)
 * data, or a browser that does not allow storage. Says plainly what still works.
 */
export function StorageStatusBanner({ state }: { state: PreferenceCardsState }) {
  if (state.status !== "corrupted" && state.status !== "unavailable") return null;

  const corrupted = state.status === "corrupted";
  const Icon = corrupted ? TriangleAlert : HardDriveDownload;

  return (
    <div
      role="status"
      className={cn(
        "rounded-2xl border p-4",
        corrupted ? "border-transparent bg-alert-surface" : "border-transparent bg-secondary",
      )}
    >
      <div className="flex gap-3">
        <Icon
          aria-hidden="true"
          className={cn(
            "mt-0.5 size-5 shrink-0",
            corrupted ? "text-alert" : "text-muted-foreground",
          )}
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">
            {corrupted ? "We couldn't read your saved cards" : "Saving isn't available here"}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {corrupted
              ? "Nothing has been deleted. New cards can't be saved until this is sorted out."
              : "This browser isn't letting the prototype store cards, so nothing can be saved on this device."}
          </p>
          <Link
            to="/"
            search={searchForView("storage")}
            className={cn(
              "-mx-2 mt-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-primary hover:bg-accent",
              focusRingClass,
            )}
          >
            {corrupted ? "See your options" : "Find out more"}
            <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
