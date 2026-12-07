import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { searchForView, type AppView } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { PrototypeNotice } from "./prototype-notice";
import { focusRingClass } from "./styles";

export const FOOTER_DISCLAIMER =
  "Student concept prototype for an Urban Company preference-card experience. Not affiliated with or endorsed by Urban Company. Synthetic data only.";

const VIEW_LABELS: Record<AppView, string> = {
  home: "Home",
  cards: "Your cards",
  storage: "Saved data",
};

/**
 * Mobile-first frame shared by every screen: prototype notice, header with an in-app back
 * link (one level up), the screen itself and the footer disclaimer.
 */
export function AppShell({
  backTo,
  children,
}: {
  /** Where the in-app back link goes; omitted on Home. */
  backTo: AppView | null;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PrototypeNotice />

      <header className="sticky top-0 z-10 border-b border-border/70 bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
        <div className="mx-auto flex h-14 w-full max-w-md items-center gap-2 px-2 sm:max-w-lg">
          {backTo !== null ? (
            <Link
              to="/"
              search={searchForView(backTo)}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-[0.9375rem] font-medium text-primary hover:bg-accent",
                focusRingClass,
              )}
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
              <span>
                Back<span className="sr-only"> to {VIEW_LABELS[backTo]}</span>
              </span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-2 px-3 text-[0.9375rem] font-semibold tracking-tight">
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

      <main className="mx-auto w-full max-w-md flex-1 px-5 pt-6 pb-10 sm:max-w-lg motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300">
        {children}
      </main>

      <footer className="border-t border-border pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <p className="mx-auto w-full max-w-md px-5 pt-5 text-[0.8125rem] leading-relaxed text-muted-foreground sm:max-w-lg">
          {FOOTER_DISCLAIMER}
        </p>
      </footer>
    </div>
  );
}
