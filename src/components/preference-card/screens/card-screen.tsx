import { Link } from "@tanstack/react-router";
import { SearchX } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { PreferenceCard } from "@/data/sample";
import { searchForView, type BookingId } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { EditableCard } from "../editable-card";
import { StatePanel } from "../state-panel";
import { StorageStatusBanner } from "../storage-status-banner";
import { actionClass } from "../styles";

/**
 * Loads one saved card from storage and renders it, or the loading, storage and
 * not-found states shared by every screen that shows a card.
 */
export function WithSavedCard({
  cardId,
  children,
}: {
  cardId: string | null;
  children: (card: PreferenceCard) => React.ReactNode;
}) {
  const { cards } = useApp();
  const state = cards.state;
  if (state.status === "loading") {
    return (
      <div aria-busy="true" className="space-y-4">
        <span className="sr-only">Loading your card…</span>
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }
  if (state.status !== "ready") return <StorageStatusBanner state={state} />;
  const card = state.cards.find((item) => item.id === cardId) ?? null;
  if (card === null) {
    return (
      <StatePanel
        tone="neutral"
        icon={<SearchX />}
        title="We couldn't find that card"
        actions={
          <Link
            to="/"
            search={searchForView("cards")}
            className={cn(actionClass.primary, "w-full")}
          >
            View your cards
          </Link>
        }
      >
        <p>It may have been deleted, perhaps in another tab.</p>
      </StatePanel>
    );
  }
  return <>{children(card)}</>;
}

/** A saved card opened on its own (from Your cards): find similar, or edit it inline. */
export function CardScreen({
  cardId,
  bookingId,
}: {
  cardId: string | null;
  bookingId: BookingId | null;
}) {
  const { go } = useApp();
  return (
    <WithSavedCard cardId={cardId}>
      {(card) => (
        <EditableCard
          card={card}
          bookingId={bookingId}
          professionalId={null}
          onDeleted={() => go({ view: "cards" }, { replace: true })}
        />
      )}
    </WithSavedCard>
  );
}
