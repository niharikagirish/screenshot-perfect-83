import { Link } from "@tanstack/react-router";

import { Skeleton } from "@/components/ui/skeleton";
import { searchForScreen, type BookingId } from "@/lib/app-navigation";
import { cardForProfessional } from "@/lib/card-draft";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import {
  findBooking,
  professionalFor,
  unavailableAtUsualTime,
  type Booking,
} from "../booking-data";
import { BookingList } from "../booking-list";
import { ProfessionalStatus, VisitDate } from "../professional-status";
import { ScreenHeading } from "../screen-heading";
import { StorageStatusBanner } from "../storage-status-banner";
import { SavedCard } from "../saved-card";
import { actionClass } from "../styles";

/** Entry B: choose a past sample booking to book again. Nothing is booked. */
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
 * Entry B, step 2, for the booking's professional, with sample slots in the next 48 hours:
 * - Priya (the sample's unavailable scenario) isn't free at the customer's usual time:
 *   "Choose Priya's next available slot" (the time selector) or "Find someone like Priya"
 *   (Your options: preference-based with her card, service-based without one);
 * - Rahul and Sunita are free: their saved card, when there is one, and "Continue with …"
 *   (the time selector). Without a card, the customer can also create one.
 */
function BookAgainDetail({ booking }: { booking: Booking }) {
  const { cards } = useApp();
  const state = cards.state;
  const professional = professionalFor(booking);
  if (professional === null) return null;
  const card = state.status === "ready" ? cardForProfessional(state.cards, professional.id) : null;
  const unavailable = unavailableAtUsualTime(booking);

  return (
    <div className="space-y-6">
      <div>
        <ScreenHeading>{booking.service}</ScreenHeading>
        <p className="mt-2 text-lg text-muted-foreground">
          {professional.name} · last visit <VisitDate booking={booking} />
        </p>
      </div>
      <ProfessionalStatus professional={professional} unavailable={unavailable} />
      {state.status === "loading" ? (
        <Skeleton className="h-12 w-full rounded-xl" />
      ) : state.status !== "ready" ? (
        <StorageStatusBanner state={state} />
      ) : unavailable ? (
        <div className="space-y-3">
          <Link
            to="/"
            search={searchForScreen({
              view: "choose",
              professionalId: professional.id,
              bookingId: booking.id,
            })}
            className={cn(actionClass.secondary, "w-full")}
          >
            Choose {professional.name}'s next available slot
          </Link>
          <Link
            to="/"
            search={searchForScreen({
              view: "matches",
              cardId: card?.id ?? null,
              bookingId: booking.id,
            })}
            className={cn(actionClass.primary, "w-full")}
          >
            Find someone like {professional.name}
          </Link>
          <p className="text-center text-base text-muted-foreground">
            Sample availability · Nothing is booked.
          </p>
        </div>
      ) : (
        <>
          {card !== null ? (
            <SavedCard card={card} />
          ) : (
            <p className="rounded-xl bg-secondary p-4 text-base">
              No Preference Card for {professional.name} yet.
            </p>
          )}
          <div className="space-y-3">
            <Link
              to="/"
              search={searchForScreen({
                view: "choose",
                professionalId: professional.id,
                bookingId: booking.id,
              })}
              className={cn(actionClass.primary, "w-full")}
            >
              Continue with {professional.name}
            </Link>
            {card === null ? (
              <Link
                to="/"
                search={searchForScreen({
                  view: "describe",
                  category: booking.category,
                  bookingId: booking.id,
                })}
                className={cn(actionClass.secondary, "w-full")}
              >
                Create a Preference Card
              </Link>
            ) : null}
            <p className="text-center text-base text-muted-foreground">
              Sample availability · Nothing is booked.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
