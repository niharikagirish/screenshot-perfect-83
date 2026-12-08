import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import type { SampleProfessional } from "@/data/sample";
import { searchForScreen, type BookingId, type Screen } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { bestAvailable } from "../alternatives";
import { useApp } from "../app-context";
import { findBooking, isUnavailable, professionalFor, type Booking } from "../booking-data";
import { BookingList } from "../booking-list";
import { findSimilarTarget } from "../card-actions";
import { NextAvailable, Rating, VisitDate } from "../professional-status";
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
 * Entry B, step 2, for one service: the previous professional and the best available one.
 * - Rahul and Sunita (available): choose either; both open the date and time selector.
 * - Priya (the sample's unavailable case): "Check Priya's next available slot" (the
 *   selector, her next slot highlighted), "Find someone like Priya" (Your options with her
 *   saved card; without one, the AI card creation first), or the best available instead.
 * Best available never needs a Preference Card. Nothing is booked.
 */
function BookAgainDetail({ booking }: { booking: Booking }) {
  const { cards } = useApp();
  const state = cards.state;
  const previous = professionalFor(booking);
  if (previous === null) return null;
  const best = bestAvailable(booking.category, previous.id);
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

      {best !== null ? (
        <ProfessionalOption label="Best available" professional={best}>
          <p className="mt-2 text-lg leading-snug">
            <NextAvailable professional={best} />
          </p>
          <Link
            to="/"
            search={searchForScreen(choose(best.id))}
            className={cn(actionClass.secondary, "mt-4 w-full")}
          >
            Book with {best.name}
          </Link>
        </ProfessionalOption>
      ) : null}
      <p className="text-center text-base text-muted-foreground">
        Prototype only · Nothing is booked.
      </p>
    </div>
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
