import type { PreferenceCard } from "@/data/sample";
import type { BookingId, ProfessionalId, Screen } from "@/lib/app-navigation";
import { cardForProfessional } from "@/lib/card-draft";

import { findBooking, isUnavailable, type Booking } from "./booking-data";

export interface CardAction {
  label: string;
  to: Screen;
}

/** A card's title, as in the reference: "Your spa preferences". */
export function cardTitle(category: string): string {
  return `Your ${category.toLocaleLowerCase()} preferences`;
}

/**
 * Where Done goes after a save:
 * - "Your professionals": to Your options when the professional isn't available (the card
 *   was made to find someone like them), otherwise back to the professional;
 * - Book again ("Find someone like Priya" without a card): on to Your options;
 * - after a recent booking: Home.
 */
export function doneTarget(
  cardId: string,
  bookingId: BookingId | null,
  professionalId: ProfessionalId | null,
): Screen {
  const booking = findBooking(bookingId);
  const unavailable = booking !== null && isUnavailable(booking);
  if (professionalId !== null) {
    return unavailable
      ? { view: "matches", cardId, bookingId, professionalId }
      : { view: "professional", professionalId };
  }
  if (bookingId !== null) {
    return unavailable ? { view: "matches", cardId, bookingId } : { view: "book-again", bookingId };
  }
  return { view: "home" };
}

/**
 * "Find someone like Priya": with her saved card, straight to Your options; without one,
 * the existing AI card creation about her first (Done then opens Your options).
 * `professionalId` is set from "Your professionals", so Back returns there.
 */
export function findSimilarTarget(
  cards: readonly PreferenceCard[],
  booking: Booking,
  professionalId: ProfessionalId | null,
): Screen {
  const card =
    booking.professionalId === null ? null : cardForProfessional(cards, booking.professionalId);
  return card !== null
    ? { view: "matches", cardId: card.id, bookingId: booking.id, professionalId }
    : { view: "describe", category: booking.category, bookingId: booking.id, professionalId };
}

/**
 * Book again's "Find someone like Priya" without a card: a new card about an unavailable
 * professional, started from the service (no professional chosen in "Your professionals").
 * Only this journey reviews the extracted preferences before saving.
 */
export function isFindSimilarCapture(
  bookingId: BookingId | null,
  professionalId: ProfessionalId | null,
): boolean {
  const booking = findBooking(bookingId);
  return professionalId === null && booking !== null && isUnavailable(booking);
}
