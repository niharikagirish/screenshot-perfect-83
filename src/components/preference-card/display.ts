import type { ServiceCategory } from "@/data/sample";
import type { Screen } from "@/lib/app-navigation";
import type { PreferenceKind } from "@/lib/preference-domain";
import { SAFETY_RATING_THRESHOLD, type CaptureInput } from "@/lib/preference-flow";

import type { JourneyContext } from "./app-context";
import { findBooking } from "./booking-data";

export const KIND_LABELS: Record<PreferenceKind | "customer", string> = {
  preference: "Preference",
  avoid: "Avoid",
  timing: "Timing",
  frequency: "How often",
  customer: "Added by you",
};

/** Where the customer wrote their words, to return and edit them. */
export function captureScreenFor(input: CaptureInput, journey: JourneyContext): Screen {
  if (input.entry === "describe") {
    return {
      view: "describe",
      category: null,
      bookingId: journey.bookingId,
      professionalId: journey.professionalId,
    };
  }
  const bookingId = findBooking(input.bookingId)?.id ?? null;
  // A good rating continues to "What made it work for you?"; a low one returns to the rating.
  return input.rating !== null && input.rating > SAFETY_RATING_THRESHOLD
    ? { view: "worked", bookingId }
    : { view: "booking", bookingId };
}
