import { Link } from "@tanstack/react-router";
import { Layers, Trash2, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
import type { PreferenceCard } from "@/data/sample";
import { searchForScreen, searchForView } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { SavedCard } from "../saved-card";
import { ScreenHeading } from "../screen-heading";
import { StorageStatusBanner } from "../storage-status-banner";
import { actionClass, focusRingClass, surfaceClass } from "../styles";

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
      <p className="mx-auto mt-1 max-w-xs text-base leading-relaxed text-muted-foreground">
        When you save a Preference Card, it will appear here with your own words beside every
        preference.
      </p>
      <Link to="/" search={searchForView("describe")} className={cn(actionClass.primary, "mt-6")}>
        Describe a preference
      </Link>
    </div>
  );
}

const linkActionClass = cn(
  "inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold",
  focusRingClass,
);

function CardActions({
  card,
  onDeleted,
  onFailed,
}: {
  card: PreferenceCard;
  onDeleted: (category: string) => void;
  onFailed: (message: string) => void;
}) {
  const { cards } = useApp();
  return (
    <div className="mt-2 flex flex-wrap justify-end gap-1">
      <Link
        to="/"
        search={searchForScreen({ view: "matches", cardId: card.id })}
        className={cn(linkActionClass, "text-primary hover:bg-accent")}
      >
        <Users aria-hidden="true" className="size-4" />
        See matches<span className="sr-only"> for your {card.category} card</span>
      </Link>
      <AlertDialog>
        <AlertDialogTrigger
          className={cn(linkActionClass, "text-destructive hover:bg-alert-surface")}
        >
          <Trash2 aria-hidden="true" className="size-4" />
          Delete<span className="sr-only"> your {card.category} card</span>
        </AlertDialogTrigger>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your {card.category} card?</AlertDialogTitle>
            <AlertDialogDescription>
              All {card.preferences.length}{" "}
              {card.preferences.length === 1 ? "preference" : "preferences"} on it will be removed
              from this browser. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className={cn(actionClass.secondary, "mt-0")}>
              Keep card
            </AlertDialogCancel>
            <AlertDialogAction
              className={actionClass.destructive}
              onClick={() => {
                const result = cards.deleteCard(card.id);
                if (result.status === "saved") onDeleted(card.category);
                else if (result.status === "changed")
                  onFailed("That card had already changed or been deleted. Nothing was removed.");
                else onFailed("The card couldn't be deleted. Nothing was changed.");
              }}
            >
              Delete card
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Saved cards, each with its source quotes, a link to possible matches and a confirmed delete. */
export function CardsScreen() {
  const { cards } = useApp();
  const cardsState = cards.state;
  const [message, setMessage] = useState<{ text: string; tone: "ok" | "error" } | null>(null);
  const headingRef = useRef<HTMLDivElement>(null);

  // The deleted card's buttons are gone: put focus back on the screen heading.
  useEffect(() => {
    if (message !== null) {
      headingRef.current?.querySelector<HTMLElement>("[data-screen-heading]")?.focus();
    }
  }, [message]);

  return (
    <div className="space-y-6">
      <div ref={headingRef}>
        <ScreenHeading>Your preference cards</ScreenHeading>
        <p className="mt-2 text-base leading-relaxed text-muted-foreground">
          Saved in this browser only. Each preference shows where it came from.
        </p>
      </div>

      <p role="status" className={cn(message === null && "sr-only")}>
        {message !== null ? (
          <span
            className={cn(
              "block rounded-2xl border p-4 text-base",
              message.tone === "ok"
                ? "border-transparent bg-success-surface text-success"
                : "border-transparent bg-alert-surface text-alert",
            )}
          >
            {message.text}
          </span>
        ) : null}
      </p>

      {cardsState.status === "loading" ? <LoadingCards /> : null}
      <StorageStatusBanner state={cardsState} />

      {cardsState.status === "ready" ? (
        cardsState.cards.length === 0 ? (
          <EmptyCards />
        ) : (
          <ul aria-label="Saved cards" className="space-y-5">
            {cardsState.cards.map((card) => (
              <li key={card.id}>
                <SavedCard card={card} />
                <CardActions
                  card={card}
                  onDeleted={(category) =>
                    setMessage({ text: `Your ${category} card was deleted.`, tone: "ok" })
                  }
                  onFailed={(text) => setMessage({ text, tone: "error" })}
                />
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
