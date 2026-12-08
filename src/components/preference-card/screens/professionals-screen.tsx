import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { PAST_BOOKINGS } from "@/data/sample";
import { searchForScreen, type ProfessionalId, type Screen } from "@/lib/app-navigation";
import { cardForProfessional } from "@/lib/card-draft";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { professionalFor, type Booking } from "../booking-data";
import { EditableCard } from "../editable-card";
import { CategoryIcon } from "../category-icon";
import { ScreenHeading } from "../screen-heading";
import { StorageStatusBanner } from "../storage-status-banner";
import { actionClass, focusRingClass, surfaceClass } from "../styles";

/** Past synthetic bookings that had a professional, one per professional. */
function bookedProfessionals(): { booking: Booking; id: ProfessionalId; name: string }[] {
  return PAST_BOOKINGS.flatMap((booking) => {
    const professional = professionalFor(booking);
    return professional === null || booking.professionalId === null
      ? []
      : [{ booking, id: booking.professionalId, name: professional.name }];
  });
}

/**
 * Where a professional's entry opens: their card when one is saved for the service;
 * otherwise the same capture screen as Book again, about this professional ("What did
 * you like about Sunita?"), whose words go to the AI like any other.
 */
function professionalTarget(booking: Booking, id: ProfessionalId, hasCard: boolean): Screen {
  return hasCard
    ? { view: "professional", professionalId: id }
    : { view: "describe", category: booking.category, bookingId: booking.id, professionalId: id };
}

/** Entry C, step 1: the professionals from past sample bookings, and whether you have a card. */
export function ProfessionalsScreen() {
  const { cards, notice } = useApp();
  const state = cards.state;
  return (
    <div className="space-y-5">
      <div>
        <ScreenHeading>Your professionals</ScreenHeading>
      </div>
      {notice !== null && notice.view === "professionals" ? (
        <p role="status" className="font-medium text-success">
          {notice.text}
        </p>
      ) : null}
      {state.status === "loading" ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : state.status !== "ready" ? (
        <StorageStatusBanner state={state} />
      ) : (
        <ul className="space-y-3">
          {bookedProfessionals().map(({ booking, id, name }) => {
            const hasCard = cardForProfessional(state.cards, id) !== null;
            return (
              <li key={id}>
                <Link
                  to="/"
                  search={searchForScreen(professionalTarget(booking, id, hasCard))}
                  className={cn(
                    surfaceClass,
                    "flex items-center gap-4 p-5 hover:bg-highlight",
                    focusRingClass,
                  )}
                >
                  <CategoryIcon category={booking.category} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg">
                      <span className="font-semibold">{name}</span> · {booking.category}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 block",
                        hasCard ? "font-medium text-success" : "text-muted-foreground",
                      )}
                    >
                      {hasCard ? "Preference card saved" : "No card yet"}
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-5 shrink-0 text-muted-foreground"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Entry C, step 2: the saved card for this professional's service, to edit or to find
 * similar professionals. With no card (for example from a pasted link), the capture
 * screen opens instead: nothing is invented for them.
 */
export function ProfessionalScreen({ professionalId }: { professionalId: ProfessionalId | null }) {
  const { cards, go, setNotice } = useApp();
  const state = cards.state;
  const entry = bookedProfessionals().find((item) => item.id === professionalId) ?? null;
  const card =
    entry !== null && state.status === "ready" ? cardForProfessional(state.cards, entry.id) : null;
  // Set by a confirmed delete: the list is next, not the capture screen.
  const deleted = useRef(false);
  const needsCapture = entry !== null && state.status === "ready" && card === null;

  useEffect(() => {
    if (needsCapture && !deleted.current) {
      go(professionalTarget(entry.booking, entry.id, false), { replace: true });
    }
  }, [needsCapture, entry, go]);

  if (entry === null) {
    return (
      <div className="space-y-4">
        <ScreenHeading>We couldn't find that professional</ScreenHeading>
        <Link
          to="/"
          search={searchForScreen({ view: "professionals" })}
          className={cn(actionClass.primary, "w-full")}
        >
          Your professionals
        </Link>
      </div>
    );
  }
  if (state.status === "loading") return <Skeleton className="h-40 w-full rounded-2xl" />;
  if (state.status !== "ready") return <StorageStatusBanner state={state} />;
  if (card === null) return <p className="sr-only">Loading…</p>;

  const { booking, name } = entry;
  return (
    <EditableCard
      card={card}
      bookingId={booking.id}
      professionalId={entry.id}
      onDeleted={() => {
        deleted.current = true;
        setNotice({ view: "professionals", text: `${name}'s card was deleted.` });
        go({ view: "professionals" }, { replace: true });
      }}
      note={
        <p className="text-base text-muted-foreground">
          <span className="font-semibold text-foreground">{name}</span> · {booking.category}
        </p>
      }
    />
  );
}
