import { useEffect, useId, useState } from "react";

import type { BookingId } from "@/lib/app-navigation";
import { isCardPromptOptedOut } from "@/lib/card-prompt-opt-out";
import type { CaptureIssue } from "@/lib/preference-flow";
import { SAFETY_RATING_THRESHOLD } from "@/lib/preference-flow";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { findBooking, professionalFor, type Booking } from "../booking-data";
import { BookingList } from "../booking-list";
import { VisitDate } from "../professional-status";
import { CAPTURE_ISSUE_TEXT } from "../capture-messages";
import { CategoryIcon } from "../category-icon";
import { ScreenHeading } from "../screen-heading";
import { StarRating } from "../star-rating";
import { actionClass, surfaceClass } from "../styles";

function BookingPicker() {
  return (
    <div className="space-y-6">
      <ScreenHeading>Rate a recent booking</ScreenHeading>
      <BookingList view="booking" />
    </div>
  );
}

/**
 * Entry A, step 1: rate a synthetic completed booking. A rating of 1–2 goes straight to
 * the Sorry screen (nothing is read or sent); 3–5 goes on to the optional Preference Card
 * invitation, "What did you like about …?", unless the customer chose "Don't ask me again",
 * which returns 3–5 stars to Home.
 */
export function BookingScreen({ bookingId }: { bookingId: BookingId | null }) {
  const booking = findBooking(bookingId);
  if (booking === null) return <BookingPicker />;
  return <BookingFeedback key={booking.id} bookingId={booking.id} />;
}

function BookingFeedback({ bookingId }: { bookingId: BookingId }) {
  const { flow, review, go } = useApp();
  const { state, dispatch, submit } = flow;
  const ratingLabelId = useId();
  const [issues, setIssues] = useState<CaptureIssue[]>([]);
  // findBooking cannot fail here: the id was validated by the caller.
  const booking = findBooking(bookingId);

  useEffect(() => {
    if (booking === null) return;
    const sameBooking = state.status !== "idle" && state.input.bookingId === booking.id;
    if (state.status === "submitting" && sameBooking) {
      go({ view: "result" }, { replace: true });
      return;
    }
    if (state.status === "done" && sameBooking) {
      review.clear();
      dispatch({ type: "edit_again" });
      return;
    }
    if (state.status === "editing" && sameBooking) return;
    review.clear();
    dispatch({
      type: "start",
      entry: "recent_booking",
      category: booking.category,
      bookingId: booking.id,
    });
    // Run on arrival only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (booking === null || state.status !== "editing" || state.input.bookingId !== booking.id) {
    return <p className="sr-only">Loading…</p>;
  }
  const { input } = state;
  const lowRating = input.rating !== null && input.rating <= SAFETY_RATING_THRESHOLD;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (booking === null) return;
    if (input.rating === null) {
      setIssues(["rating_required"]);
      return;
    }
    setIssues([]);
    if (lowRating) {
      // 1–2 stars: the existing safety route, decided locally; no words are read or sent.
      const problems = submit();
      setIssues(problems);
      if (problems.length === 0) go({ view: "result" });
      return;
    }
    if (isCardPromptOptedOut()) {
      // "Don't ask me again": no card prompt after a good rating.
      dispatch({ type: "reset" });
      go({ view: "home" });
      return;
    }
    go({ view: "worked", bookingId: booking.id });
  }

  const ratingIssue = issues.find(
    (issue) => issue === "rating_required" || issue === "rating_invalid",
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <ScreenHeading>How was your visit?</ScreenHeading>
      <BookingSummary booking={booking} />

      <fieldset>
        <legend id={ratingLabelId} className="text-lg font-medium">
          Your rating
        </legend>
        <div className="mt-3">
          <StarRating
            labelId={ratingLabelId}
            value={input.rating}
            invalid={ratingIssue !== undefined}
            onChange={(rating) => dispatch({ type: "edit", patch: { rating } })}
          />
        </div>
        {ratingIssue !== undefined ? (
          <p className="mt-2 text-sm font-medium text-destructive">
            {CAPTURE_ISSUE_TEXT[ratingIssue]}
          </p>
        ) : null}
      </fieldset>

      <button type="submit" className={cn(actionClass.primary, "w-full")}>
        Continue
      </button>
    </form>
  );
}

/** The booking being rated: service, when and who, all synthetic. */
export function BookingSummary({ booking }: { booking: Booking }) {
  const professional = professionalFor(booking);
  return (
    <div className={cn(surfaceClass, "flex items-center gap-4 p-4")}>
      <CategoryIcon category={booking.category} />
      <div className="min-w-0">
        <p className="text-lg font-semibold">{booking.service}</p>
        <p className="text-muted-foreground">
          <VisitDate booking={booking} />
          {professional !== null ? ` · with ${professional.name}` : ""}
        </p>
      </div>
    </div>
  );
}
