import { Link } from "@tanstack/react-router";
import { CircleCheck, CircleDashed } from "lucide-react";
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import type { SampleProfessional } from "@/data/sample";
import { useNow } from "@/hooks/use-now";
import { searchForScreen, type BookingId, type Screen } from "@/lib/app-navigation";
import { cardForProfessional } from "@/lib/card-draft";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import {
  BEST_AVAILABLE,
  bestAvailableSlots,
  findBooking,
  isUnavailable,
  professionalFor,
  type Booking,
} from "../booking-data";
import { BookingList } from "../booking-list";
import { findSimilarTarget } from "../card-actions";
import { NextAvailable, Rating, SlotText, VisitDate } from "../professional-status";
import { ScreenHeading } from "../screen-heading";
import { StorageStatusBanner } from "../storage-status-banner";
import { actionClass, surfaceClass } from "../styles";

/** Entry B: choose a previously completed service to book again. Nothing is booked. */
export function BookAgainScreen({ bookingId }: { bookingId: BookingId | null }) {
  const booking = findBooking(bookingId);
  if (booking === null) {
    return (
      <div className="space-y-5">
        <ScreenHeading>Book again</ScreenHeading>
        <BookingList view="book-again" />
      </div>
    );
  }
  return <BookAgainDetail booking={booking} />;
}

/**
 * Entry B, step 2, for one service. Booking the service comes first: Best available is a
 * service-led choice with no named professional, profile or rating, just its earliest time.
 * - Previous professional available (Sunita): an optional choice beside Best available;
 *   both open the date and time selector.
 * - Previous professional unavailable (Priya, Rahul): "Check {name}'s next available slot"
 *   (the selector, their next slot highlighted), "Find someone like {name}" (the matches
 *   with their saved card; without one, the AI card creation first), then Best available.
 * Best available never needs a Preference Card. Nothing is booked.
 */
function BookAgainDetail({ booking }: { booking: Booking }) {
  const { cards } = useApp();
  const now = useNow();
  const state = cards.state;
  const previous = professionalFor(booking);
  if (previous === null) return null;
  const bestSlot = now === null ? undefined : bestAvailableSlots(booking, now)[0];
  const unavailable = isUnavailable(booking);
  const choose = (professionalId: string): Screen => ({
    view: "choose",
    professionalId,
    bookingId: booking.id,
  });

  return (
    <div className="space-y-6">
      <div>
        <ScreenHeading>{booking.service}</ScreenHeading>
        <p className="mt-2 text-lg text-muted-foreground">
          Last booked <VisitDate booking={booking} />
        </p>
      </div>

      <ProfessionalOption label="Your previous professional" professional={previous} highlighted>
        {state.status === "ready" ? (
          <CardStatus saved={cardForProfessional(state.cards, previous.id) !== null} />
        ) : null}
        {unavailable ? (
          <>
            <p className="mt-2 text-lg leading-snug font-semibold">
              {previous.name} isn't available right now.
            </p>
            <p className="mt-1 text-base leading-snug">
              <NextAvailable professional={previous} />
            </p>
            {state.status === "loading" ? (
              <Skeleton className="mt-4 h-28 w-full rounded-xl" />
            ) : state.status !== "ready" ? (
              <div className="mt-4">
                <StorageStatusBanner state={state} />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <Link
                  to="/"
                  search={searchForScreen(choose(previous.id))}
                  className={cn(actionClass.primary, "w-full")}
                >
                  Check {previous.name}'s next available slot
                </Link>
                <Link
                  to="/"
                  search={searchForScreen(findSimilarTarget(state.cards, booking, null))}
                  className={cn(actionClass.secondary, "w-full")}
                >
                  Find someone like {previous.name}
                </Link>
                <Link
                  to="/"
                  search={searchForScreen({ view: "available", bookingId: booking.id })}
                  className="block text-center text-base text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  Skip · show all available professionals
                </Link>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="mt-2 text-lg leading-snug">
              <NextAvailable professional={previous} />
            </p>
            <Link
              to="/"
              search={searchForScreen(choose(previous.id))}
              className={cn(actionClass.primary, "mt-4 w-full")}
            >
              Book with {previous.name}
            </Link>
          </>
        )}
      </ProfessionalOption>

      <section aria-label="Best available" className={cn(surfaceClass, "p-5")}>
        {/* Service-led: no professional's name, profile or rating here. */}
        <h2 className="text-xl font-semibold tracking-tight">Best available</h2>
        <p className="mt-1 text-base text-muted-foreground">{booking.service}</p>
        <p className="mt-2 text-lg leading-snug">
          Earliest available:{" "}
          {now !== null && bestSlot !== undefined ? (
            <span className="font-semibold">
              <SlotText slot={bestSlot} now={now} />
            </span>
          ) : (
            <span
              aria-hidden="true"
              className="inline-block h-5 w-40 animate-pulse rounded-md bg-muted align-middle"
            />
          )}
        </p>
        <Link
          to="/"
          search={searchForScreen(choose(BEST_AVAILABLE))}
          className={cn(actionClass.secondary, "mt-4 w-full")}
        >
          Book best available
        </Link>
      </section>
      <p className="text-center text-base text-muted-foreground">
        Prototype only · Nothing is booked.
      </p>
    </div>
  );
}

/** Whether the previous professional has a saved Preference Card. */
function CardStatus({ saved }: { saved: boolean }) {
  return (
    <p
      className={cn(
        "mt-2 flex items-center gap-1.5 text-base font-medium",
        saved ? "text-success" : "text-muted-foreground",
      )}
    >
      {saved ? (
        <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
      ) : (
        <CircleDashed aria-hidden="true" className="size-5 shrink-0" />
      )}
      {saved ? "Preference Card saved" : "No Preference Card saved"}
    </p>
  );
}

/** One professional to choose: a label, name and rating, then the screen's own detail. */
function ProfessionalOption({
  label,
  professional,
  highlighted = false,
  children,
}: {
  label: string;
  professional: SampleProfessional;
  highlighted?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={`${label}: ${professional.name}`}
      className={cn(
        "rounded-2xl p-5",
        highlighted ? "border-2 border-primary bg-highlight" : cn(surfaceClass),
      )}
    >
      <p className="text-base font-medium text-primary-strong">{label}</p>
      <div className="mt-1 flex items-start justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">{professional.name}</h2>
        <Rating professional={professional} />
      </div>
      {children}
    </section>
  );
}
