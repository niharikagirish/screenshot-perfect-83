import type { BookingId, ProfessionalId, Screen } from "@/lib/app-navigation";

import { findBooking, unavailableAtUsualTime } from "./booking-data";

export interface CardAction {
  label: string;
  to: Screen;
}

/** A card's title, as in the reference: "Your spa preferences". */
export function cardTitle(category: string): string {
  return `Your ${category.toLocaleLowerCase()} preferences`;
}

/**
 * Where Done goes after a save: "Your professionals" back to the list, Book again on to
 * Your options (or back to the booking when its professional is free), and after a
 * recent booking, Home.
 */
export function doneTarget(
  cardId: string,
  bookingId: BookingId | null,
  professionalId: ProfessionalId | null,
): Screen {
  if (professionalId !== null) return { view: "professionals" };
  if (bookingId !== null) {
    // Book again: when the professional isn't free, on to Your options; otherwise back
    // to the booking, where the new card now shows with "Continue with …".
    const booking = findBooking(bookingId);
    return booking !== null && unavailableAtUsualTime(booking)
      ? { view: "matches", cardId, bookingId }
      : { view: "book-again", bookingId };
  }
  return { view: "home" };
}
