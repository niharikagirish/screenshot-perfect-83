import { Link } from "@tanstack/react-router";
import { Layers } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { PreferenceCardsState } from "@/hooks/use-preference-cards";
import { searchForView } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { SavedCard } from "../saved-card";
import { ScreenHeading } from "../screen-heading";
import { StorageStatusBanner } from "../storage-status-banner";
import { actionClass, surfaceClass } from "../styles";

function LoadingCards() {
  return (
    <div aria-busy="true" className="space-y-4">
      <span className="sr-only">Loading your saved cards…</span>
      {[0, 1].map((index) => (
        <div key={index} className={cn(surfaceClass, "p-5")}>
          <div className="flex gap-3">
            <Skeleton className="size-11 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
          <Skeleton className="mt-5 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

function EmptyCards() {
  return (
    <div className={cn(surfaceClass, "px-6 py-10 text-center")}>
      <span
        aria-hidden="true"
        className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground"
      >
        <Layers className="size-6" />
      </span>
      <p className="mt-4 text-lg font-semibold tracking-tight">No cards yet</p>
      <p className="mx-auto mt-1 max-w-xs text-[0.9375rem] leading-relaxed text-muted-foreground">
        When you save a Preference Card, it will appear here with your own words beside every
        preference.
      </p>
      <Link to="/" search={searchForView("home")} className={cn(actionClass.secondary, "mt-6")}>
        Back to home
      </Link>
    </div>
  );
}

/** Read-only list of saved cards. Editing and deleting come in a later milestone. */
export function CardsScreen({ cardsState }: { cardsState: PreferenceCardsState }) {
  return (
    <div className="space-y-6">
      <div>
        <ScreenHeading>Your preference cards</ScreenHeading>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
          Saved in this browser only. Each preference shows where it came from.
        </p>
      </div>

      {cardsState.status === "loading" ? <LoadingCards /> : null}
      <StorageStatusBanner state={cardsState} />

      {cardsState.status === "ready" ? (
        cardsState.cards.length === 0 ? (
          <EmptyCards />
        ) : (
          <ul aria-label="Saved cards" className="space-y-4">
            {cardsState.cards.map((card) => (
              <li key={card.id}>
                <SavedCard card={card} />
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
