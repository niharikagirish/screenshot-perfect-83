import { useEffect, useId, useState } from "react";

import { examplesFor } from "@/data/example-phrases";
import type { ServiceCategory } from "@/data/sample";
import type { BookingId, ProfessionalId } from "@/lib/app-navigation";
import type { CaptureIssue } from "@/lib/preference-flow";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { findBooking, professionalFor } from "../booking-data";
import { isFindSimilarCapture } from "../card-actions";
import { CAPTURE_ISSUE_TEXT, isRetryNotice, noticeText } from "../capture-messages";
import { CategoryPicker } from "../category-picker";
import { MessageField } from "../message-field";
import { ScreenHeading } from "../screen-heading";
import { actionClass } from "../styles";

/**
 * Entry B: the customer picks a service and describes how they like it. There is no
 * rating step, so nothing here is sent with a rating.
 */
export function DescribeScreen({
  presetCategory: requestedCategory,
  bookingId,
  professionalId,
}: {
  presetCategory: ServiceCategory | null;
  /** Book again or "Your professionals": the past booking these preferences are about. */
  bookingId: BookingId | null;
  /** "Your professionals": the professional the new card is for, for Back. */
  professionalId: ProfessionalId | null;
}) {
  const { flow, review, go, journey } = useApp();
  const booking = findBooking(bookingId);
  const professional = booking === null ? null : professionalFor(booking);
  // A booking fixes the service.
  const presetCategory = booking?.category ?? requestedCategory;
  const { state, dispatch, submit } = flow;
  const categoryLabelId = useId();
  const [issues, setIssues] = useState<CaptureIssue[]>([]);

  // Arrive with a fresh draft, or return to the customer's own words after an outcome.
  useEffect(() => {
    journey.set({ bookingId: booking?.id ?? null, professionalId });
    if (state.status === "submitting" && state.input.entry === "describe") {
      go({ view: "result" }, { replace: true });
      return;
    }
    if (state.status === "done" && state.input.entry === "describe") {
      review.clear();
      dispatch({ type: "edit_again" });
      return;
    }
    if (
      state.status === "editing" &&
      state.input.entry === "describe" &&
      (presetCategory === null || presetCategory === state.input.category)
    ) {
      return;
    }
    review.clear();
    dispatch(
      presetCategory === null
        ? { type: "start", entry: "describe" }
        : { type: "start", entry: "describe", category: presetCategory },
    );
    // Run on arrival only; later changes come from the customer's own edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state.status !== "editing" || state.input.entry !== "describe") {
    return <p className="sr-only">Loading…</p>;
  }
  const { input, notice } = state;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const problems = submit();
    setIssues(problems);
    if (problems.length === 0) go({ view: "result" });
  }

  const messageIssue = issues.find(
    (issue) => issue === "message_required" || issue === "message_too_long",
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {booking !== null ? (
        <div>
          <ScreenHeading>
            {professional !== null
              ? isFindSimilarCapture(booking.id, professionalId)
                ? `What did you like about your experience with ${professional.name}?`
                : `What did you like about ${professional.name}?`
              : `How do you like your ${booking.service.toLocaleLowerCase()}?`}
          </ScreenHeading>
        </div>
      ) : (
        <div>
          <ScreenHeading>Describe how you like it</ScreenHeading>
        </div>
      )}

      {booking === null ? (
        <fieldset>
          <legend id={categoryLabelId} className="font-semibold">
            Which service is this about?
          </legend>
          <div className="mt-3">
            <CategoryPicker
              labelId={categoryLabelId}
              value={input.category}
              invalid={issues.includes("category_required")}
              onChange={(category) => dispatch({ type: "edit", patch: { category } })}
            />
          </div>
          {issues.includes("category_required") ? (
            <p className="mt-2 text-sm font-medium text-destructive">
              {CAPTURE_ISSUE_TEXT.category_required}
            </p>
          ) : null}
        </fieldset>
      ) : null}

      <MessageField
        label={
          professional !== null && booking !== null
            ? `Tell us what ${professional.name} did well.`
            : "Tell us in a few words."
        }
        examples={input.category === null ? [] : examplesFor(input.category)}
        value={input.message}
        onChange={(message) => {
          dispatch({ type: "edit", patch: { message } });
        }}
        error={
          messageIssue !== undefined
            ? CAPTURE_ISSUE_TEXT[messageIssue]
            : notice !== undefined
              ? noticeText(notice)
              : null
        }
      />

      {/* Grey and disabled until there are words; purple as soon as there are. */}
      <button
        type="submit"
        disabled={input.message.trim().length === 0}
        className={cn(actionClass.primary, "w-full")}
      >
        {isRetryNotice(notice) ? "Try again" : "Build my card"}
      </button>
    </form>
  );
}
