import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { PAST_BOOKINGS } from "@/data/sample";
import { searchForScreen, type ProfessionalId } from "@/lib/app-navigation";
import { existingCardFor } from "@/lib/card-draft";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { professionalFor, type Booking } from "../booking-data";
import { cardTitle } from "../card-actions";
import { EditableCard, NewCardEditor } from "../editable-card";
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

/** Entry C, step 1: the professionals from past sample bookings, and whether you have a card. */
export function ProfessionalsScreen() {
  const { cards } = useApp();
  const state = cards.state;
  return (
    <div className="space-y-5">
      <div>
        <ScreenHeading>Your professionals</ScreenHeading>
      </div>
      {state.status === "loading" ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : state.status !== "ready" ? (
        <StorageStatusBanner state={state} />
      ) : (
        <ul className="space-y-3">
          {bookedProfessionals().map(({ booking, id, name }) => {
            const hasCard = existingCardFor(state.cards, booking.category) !== null;
            return (
              <li key={id}>
                <Link
                  to="/"
                  search={searchForScreen({ view: "professional", professionalId: id })}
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

/** Entry C, step 2: the card for this professional's service, or an empty editor to create one. */
export function ProfessionalScreen({ professionalId }: { professionalId: ProfessionalId | null }) {
  const { cards, go } = useApp();
  // Set when the empty editor has just created this professional's card.
  const [created, setCreated] = useState(false);
  const state = cards.state;
  const entry = bookedProfessionals().find((item) => item.id === professionalId) ?? null;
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

  const { booking, name } = entry;
  const card = existingCardFor(state.cards, booking.category);
  if (card !== null) {
    return (
      <EditableCard
        card={card}
        bookingId={booking.id}
        professionalId={entry.id}
        justSaved={created}
        note={
          <p className="text-base text-muted-foreground">
            <span className="font-semibold text-foreground">{name}</span> · {booking.category}
          </p>
        }
      />
    );
  }
  // No card yet: the empty editor opens straight away. Nothing is invented for them.
  return (
    <div className="space-y-5">
      <p className="text-base text-muted-foreground">
        <span className="font-semibold text-foreground">{name}</span> · {booking.category}
      </p>
      <div>
        <ScreenHeading>{cardTitle(booking.category)}</ScreenHeading>
        <p className="mt-2 text-lg text-muted-foreground">No card yet</p>
      </div>
      <NewCardEditor
        category={booking.category}
        professional={{ id: entry.id, name }}
        onCreated={() => setCreated(true)}
        onCancel={() => go({ view: "professionals" })}
      />
    </div>
  );
}
