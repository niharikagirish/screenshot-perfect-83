import { Link } from "@tanstack/react-router";

import { Skeleton } from "@/components/ui/skeleton";
import {
  searchForScreen,
  searchForView,
  type Availability,
  type BookingId,
} from "@/lib/app-navigation";
import { existingCardFor } from "@/lib/card-draft";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { availabilityOf, findBooking, professionalFor, type Booking } from "../booking-data";
import { BookingList } from "../booking-list";
import { ProfessionalStatus } from "../professional-status";
import { ScreenHeading } from "../screen-heading";
import { StorageStatusBanner } from "../storage-status-banner";
import { SavedCard } from "../saved-card";
import { actionClass } from "../styles";

/** Entry B: choose a past sample booking to book again. Nothing is booked. */
export function BookAgainScreen({
  bookingId,
  availability,
}: {
  bookingId: BookingId | null;
  /**
   * Developer-only override from the URL (`avail=available`); null, as customers always
   * have, keeps the sample data, in which Priya isn't available this Saturday.
   */
  availability: Availability | null;
}) {
  const booking = findBooking(bookingId);
  if (booking === null) {
    return (
      <div className="space-y-5">
        <ScreenHeading>Book again</ScreenHeading>
        <BookingList view="book-again" />
      </div>
    );
  }
  return <BookAgainDetail booking={booking} availability={availability} />;
}

/**
 * Entry B, step 2: is the last professional free this Saturday? In the sample data Priya
 * isn't, so customers see two actions. "Wait for Priya" shows her next sample slot as a
 * prototype selection (nothing is booked). "Find someone like Priya" branches on the cards:
 * - a card for this service exists: straight to Your options, using that card;
 * - no card yet: the capture screen, real AI extraction and a confirmed save first, then
 *   the same Your options screen.
 * The "available" view (slot, card, Continue; nothing is booked) is reachable only with
 * the developer-only `avail=available` URL parameter: there is no customer-facing switch.
 */
function BookAgainDetail({
  booking,
  availability,
}: {
  booking: Booking;
  availability: Availability | null;
}) {
  const { cards } = useApp();
  const state = cards.state;
  const professional = professionalFor(booking);
  const card = state.status === "ready" ? existingCardFor(state.cards, booking.category) : null;
  const status =
    professional === null ? "unavailable" : availabilityOf(professional, availability).status;

  return (
    <div className="space-y-6">
      <div>
        <ScreenHeading>{booking.service}</ScreenHeading>
        <p className="mt-2 text-lg text-muted-foreground">
          {professional !== null ? `${professional.name} · ` : ""}
          {booking.when}
        </p>
      </div>
      {professional !== null ? (
        <ProfessionalStatus professional={professional} availability={availability} />
      ) : null}
      {state.status === "loading" ? (
        <Skeleton className="h-12 w-full rounded-xl" />
      ) : state.status !== "ready" ? (
        <StorageStatusBanner state={state} />
      ) : status === "available" && professional !== null ? (
        <>
          {card !== null ? <SavedCard card={card} /> : null}
          <div className="space-y-3">
            <Link
              to="/"
              search={searchForView("home")}
              className={cn(actionClass.primary, "w-full")}
            >
              Continue with {professional.name}
            </Link>
            <p className="text-center text-base text-muted-foreground">
              Sample availability · Nothing is booked.
            </p>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {professional !== null ? (
            <Link
              to="/"
              search={searchForScreen({ view: "wait", bookingId: booking.id })}
              className={cn(actionClass.secondary, "w-full")}
            >
              Wait for {professional.name}
            </Link>
          ) : null}
          <Link
            to="/"
            search={searchForScreen(
              card !== null
                ? { view: "matches", cardId: card.id, bookingId: booking.id }
                : { view: "describe", category: booking.category, bookingId: booking.id },
            )}
            className={cn(actionClass.primary, "w-full")}
          >
            {professional !== null
              ? `Find someone like ${professional.name}`
              : "Find a professional"}
          </Link>
          <p className="text-center text-base text-muted-foreground">
            Sample availability · Nothing is booked.
          </p>
        </div>
      )}
    </div>
  );
}
