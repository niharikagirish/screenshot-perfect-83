import { Loader2, ShieldAlert } from "lucide-react";
import { useEffect, useRef } from "react";

import { acceptDraft, createReviewDraft } from "@/lib/card-draft";
import { noticeFor, type FlowOutcome } from "@/lib/preference-flow";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { findBooking, linkableProfessionalFor } from "../booking-data";
import { captureScreenFor } from "../display";
import { ScreenHeading } from "../screen-heading";
import { StatePanel } from "../state-panel";
import { actionClass } from "../styles";

/**
 * Reading the customer's words, then one of three things:
 * - a valid card: it is saved (Saving screen), then shown once;
 * - a complaint or a low rating: the safety screen;
 * - anything else (too vague, another service, AI unavailable, timeout, an invalid AI
 *   answer): back to the capture screen, where a short notice sits under the customer's
 *   own words, which are kept. Nothing is saved.
 */
export function ResultScreen() {
  const { flow, review, go, journey } = useApp();
  const { state } = flow;
  const handled = useRef<FlowOutcome | null>(null);

  useEffect(() => {
    // Without a submitted draft (for example after a refresh) there is nothing to show.
    if (state.status === "idle") {
      go({ view: "home" }, { replace: true });
      return;
    }
    if (state.status === "editing") {
      go(captureScreenFor(state.input, journey), { replace: true });
      return;
    }
    if (state.status !== "done" || handled.current === state.outcome) return;
    const { input, outcome } = state;

    if (outcome.kind === "review") {
      handled.current = outcome;
      // Book again and "Your professionals" describe a past booking: link its professional.
      const professional = linkableProfessionalFor(
        findBooking(input.bookingId ?? journey.bookingId),
      );
      review.begin(
        acceptDraft(
          createReviewDraft({
            origin: outcome.mode,
            category: outcome.category,
            message: input.message.trim(),
            preferences: outcome.preferences,
            professional,
          }),
        ),
      );
      go({ view: "confirm" }, { replace: true });
      return;
    }
    if (noticeFor(outcome) !== null) {
      // The capture screen turns this outcome into an inline notice above its button.
      handled.current = outcome;
      go(captureScreenFor(input, journey), { replace: true });
    }
  }, [state, review, go, journey]);

  if (state.status === "submitting") {
    return (
      <div className="space-y-6" aria-busy="true">
        <div>
          <ScreenHeading>Building your card…</ScreenHeading>
          <p role="status" className="mt-3 flex items-center gap-2 text-muted-foreground">
            <Loader2 aria-hidden="true" className="size-5 animate-spin text-primary" />
            One moment.
          </p>
        </div>
      </div>
    );
  }

  if (state.status === "done" && state.outcome.kind === "safety") {
    // A low rating or a problem in the customer's words: no card, nothing saved.
    return (
      <StatePanel
        tone="safety"
        icon={<ShieldAlert />}
        title="Sorry the visit wasn't right."
        actions={
          <button
            type="button"
            className={cn(actionClass.primary, "w-full")}
            onClick={() => go({ view: "home" })}
          >
            Back to home
          </button>
        }
      >
        <p>We won't save preferences from this visit.</p>
      </StatePanel>
    );
  }

  return <p className="sr-only">Loading…</p>;
}
