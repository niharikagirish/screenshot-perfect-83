import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { PAST_BOOKINGS } from "@/data/sample";
import { searchForScreen, type ProfessionalId } from "@/lib/app-navigation";
import { cardForProfessional } from "@/lib/card-draft";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { isUnavailable, professionalById, professionalFor, type Booking } from "../booking-data";
import { findSimilarTarget } from "../card-actions";
import { NextAvailable, Rating } from "../professional-status";
import { SlotSelector } from "./choose-screen";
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

/**
 * Entry C, step 2, for one professional:
 * - available (Rahul, Sunita): the date and time selector right here, with Continue, then
 *   an optional Preference Card below (booking never needs one);
 * - unavailable (Priya): her next available slot in one line, then "Choose Priya's next
 *   available slot" (the selector) or "Find someone like Priya" (her saved card, or the AI
 *   card creation first, then Your options).
 * A saved card shows below with Edit card and delete, as before.
 */
export function ProfessionalScreen({ professionalId }: { professionalId: ProfessionalId | null }) {
  const { cards, go, setNotice } = useApp();
  const state = cards.state;
  const entry = bookedProfessionals().find((item) => item.id === professionalId) ?? null;
  const professional = professionalById(entry?.id ?? null);

  if (entry === null || professional === null) {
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
  const { booking, name } = entry;
  const unavailable = isUnavailable(booking);
  const card = state.status === "ready" ? cardForProfessional(state.cards, entry.id) : null;

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-start justify-between gap-3">
          <ScreenHeading>{name}</ScreenHeading>
          <Rating professional={professional} />
        </div>
        <p className="mt-1 text-lg text-muted-foreground">{booking.service}</p>
      </div>

      {unavailable ? (
        <section aria-label={`Booking with ${name}`} className="space-y-4">
          <div className="rounded-2xl bg-secondary p-4 text-lg leading-snug">
            <p className="font-semibold">{name} isn't available right now.</p>
            <p className="mt-1 text-base">
              <NextAvailable professional={professional} />
            </p>
          </div>
          <Link
            to="/"
            search={searchForScreen({
              view: "choose",
              professionalId: entry.id,
              bookingId: booking.id,
              returnTo: entry.id,
            })}
            className={cn(actionClass.primary, "w-full")}
          >
            Choose {name}'s next available slot
          </Link>
          {state.status === "ready" ? (
            <Link
              to="/"
              search={searchForScreen(findSimilarTarget(state.cards, booking, entry.id))}
              className={cn(actionClass.secondary, "w-full")}
            >
              Find someone like {name}
            </Link>
          ) : null}
        </section>
      ) : (
        <section aria-labelledby={`${entry.id}-book`} className="space-y-4">
          <h2 id={`${entry.id}-book`} className="text-xl font-semibold tracking-tight">
            Choose a date and time
          </h2>
          <SlotSelector professional={professional} bookingId={booking.id} returnTo={entry.id} />
        </section>
      )}

      {state.status === "loading" ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : state.status !== "ready" ? (
        <StorageStatusBanner state={state} />
      ) : card !== null ? (
        <div className="border-t border-border pt-6">
          <EditableCard
            card={card}
            bookingId={booking.id}
            professionalId={entry.id}
            embedded
            onDeleted={() => {
              setNotice({ view: "professionals", text: `${name}'s card was deleted.` });
              go({ view: "professionals" }, { replace: true });
            }}
          />
        </div>
      ) : !unavailable ? (
        <section
          aria-labelledby={`${entry.id}-card`}
          className="space-y-3 border-t border-border pt-6"
        >
          <h2 id={`${entry.id}-card`} className="text-xl font-semibold tracking-tight">
            Preference Card <span className="font-normal text-muted-foreground">(optional)</span>
          </h2>
          <p className="text-lg text-muted-foreground">
            Save how you like it done, in your own words. You don't need one to book.
          </p>
          <Link
            to="/"
            search={searchForScreen({
              view: "describe",
              category: booking.category,
              bookingId: booking.id,
              professionalId: entry.id,
            })}
            className={cn(actionClass.secondary, "w-full")}
          >
            Create a Preference Card
          </Link>
        </section>
      ) : null}
    </div>
  );
}
