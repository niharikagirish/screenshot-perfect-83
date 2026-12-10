import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import type { HomeSearch } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { focusRingClass } from "./styles";
import { Toaster } from "@/components/ui/sonner";

export const FOOTER_DISCLAIMER = "Concept prototype · Not affiliated with UC";

/** One centred column: comfortable on a phone, wider (not a phone-width strip) on desktop. */
const COLUMN = "mx-auto w-full max-w-md sm:max-w-xl md:max-w-3xl";

export interface BackLink {
  search: HomeSearch;
  /** Where it goes, for screen readers ("Back to …"). */
  label: string;
}

/**
 * A double-click's second click would land on whatever the first one opened, often a
 * primary action in the same place ("Save card", then "See your options"). Nothing in
 * the app uses double-click, so a repeat click on a button or link is ignored.
 */
function ignoreRepeatClick(event: React.MouseEvent) {
  if (event.detail < 2) return;
  if (!(event.target instanceof Element) || event.target.closest("a, button") === null) return;
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Mobile-first frame shared by every screen: header with an in-app back link (one level
 * up), the screen itself and a one-line prototype disclaimer.
 */
export function AppShell({ back, children }: { back: BackLink | null; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-background">
        <div className={cn(COLUMN, "flex h-16 items-center gap-2 px-3")}>
          {back !== null ? (
            <Link
              to="/"
              search={back.search}
              className={cn(
                "inline-flex min-h-12 items-center gap-1.5 rounded-xl px-3 text-base font-medium text-primary hover:bg-accent",
                focusRingClass,
              )}
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
              <span>
                Back<span className="sr-only"> to {back.label}</span>
              </span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-2 px-3 text-base font-semibold tracking-tight">
              <span
                aria-hidden="true"
                className="inline-flex size-7 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground"
              >
                P
              </span>
              Preference Card
            </span>
          )}
        </div>
      </header>

      <main
        className={cn(COLUMN, "flex-1 px-5 pt-8 pb-12 md:px-8")}
        onClickCapture={ignoreRepeatClick}
      >
        {children}
      </main>

      <footer className="border-t border-border pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <p
          className={cn(
            COLUMN,
            "px-5 pt-4 text-sm whitespace-nowrap text-muted-foreground md:px-8",
          )}
        >
          {FOOTER_DISCLAIMER}
        </p>
      </footer>
      <Toaster position="top-center" />
    </div>
  );
}
