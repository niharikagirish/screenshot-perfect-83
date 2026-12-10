import { useEffect } from "react";

import type { BookingId } from "@/lib/app-navigation";
import {
  SAFETY_RATING_THRESHOLD,
  type CaptureInput,
  type CaptureNotice,
} from "@/lib/preference-flow";

import { useApp } from "./app-context";
import { findBooking, type Booking } from "./booking-data";

/**
 * The screens after a good rating need that rating, in memory. Without it (a refresh, a
 * shared link, a low rating) they return to the rating step for the same booking.
 */
export function useRatedBooking(
  bookingId: BookingId | null,
): { booking: Booking; input: CaptureInput; notice: CaptureNotice | undefined } | null {
  const { flow, review, go } = useApp();
  const { state, dispatch } = flow;
  const booking = findBooking(bookingId);
  const sameBooking =
    booking !== null &&
    state.status !== "idle" &&
    state.input.entry === "recent_booking" &&
    state.input.bookingId === booking.id;
  const goodRating =
    sameBooking && state.input.rating !== null && state.input.rating > SAFETY_RATING_THRESHOLD;

  useEffect(() => {
    if (state.status === "submitting" && sameBooking) {
      go({ view: "result" }, { replace: true });
      return;
    }
    if (state.status === "done" && goodRating) {
      // Back from an outcome: return to the customer's own, editable words.
      review.clear();
      dispatch({ type: "edit_again" });
      return;
    }
    if (!goodRating) go({ view: "booking", bookingId: booking?.id ?? null }, { replace: true });
  });

  if (booking === null || !goodRating || state.status !== "editing") return null;
  return { booking, input: state.input, notice: state.notice };
}
