import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { CommitResult } from "@/hooks/use-preference-cards";
import { searchForView } from "@/lib/app-navigation";
import { applySavePlan, planSave, reviewStatus, type SavePlan } from "@/lib/card-draft";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { findBooking, professionalFor } from "../booking-data";
import { isFindSimilarCapture } from "../card-actions";
import { SavedCard } from "../saved-card";
import { ScreenHeading } from "../screen-heading";
import { actionClass } from "../styles";

const FAILURE_TEXT: Record<Extract<CommitResult, { status: "failed" }>["reason"], string> = {
  unavailable: "This browser isn't letting the prototype save anything, so nothing was saved.",
  corrupted: "Your saved cards can't be read, so nothing was saved.",
  invalid_cards: "Something about this card couldn't be saved. Nothing was changed.",
  write_failed: "The browser refused to save (it may be full). Nothing was changed.",
};

/**
 * Saving, between a valid extraction and the saved card. The card is saved automatically
 * (there is no separate preview to confirm), then the saved screen shows it once. With a
 * card already saved for this professional, the new feedback REPLACES its preferences:
 * the card keeps its id, service and professional, and holds only the newly extracted
 * preferences and avoid instructions. No other card changes. Nothing is written until the
 * extraction succeeded; if the browser refuses, the old card stays as it was, no success
 * is shown, and the customer can try again.
 *
 * Book again's "Find someone like Priya" (no card yet) is the one exception: the customer
 * reviews the extracted preferences and saves them with a button, and only then sees the
 * matching professionals.
 */
export function ConfirmScreen() {
  const { review, cards, flow, go, journey, setLastSave } = useApp();
  const draft = review.draft;
  const [problem, setProblem] = useState<ReactNode>(null);
  const problemRef = useRef<HTMLDivElement>(null);
  // Once saved, the draft is cleared on purpose: do not treat that as a lost draft.
  const finished = useRef(false);

  const ready = draft !== null && reviewStatus(draft).canContinue;
  useEffect(() => {
    if (finished.current) return;
    if (draft === null || !ready) go({ view: "home" }, { replace: true });
  }, [draft, ready, go]);

  const cardList = cards.state.status === "ready" ? cards.state.cards : null;
  const plan: SavePlan | null = useMemo(
    () =>
      draft !== null && cardList !== null
        ? planSave({ draft, cards: cardList, choice: "replace" })
        : null,
    [draft, cardList],
  );

  const describing = flow.state.status !== "idle" && flow.state.input.entry === "describe";
  const reviewFirst = describing && isFindSimilarCapture(journey.bookingId, journey.professionalId);
  const [confirmed, setConfirmed] = useState(false);

  function save() {
    // Saves once: a repeated attempt after success is ignored.
    if (plan === null || draft === null || finished.current) return;
    const result = cards.commitCards((current) => applySavePlan(current, plan));
    if (result.status === "saved") {
      finished.current = true;
      // Book again and "Your professionals" keep their context, so Done knows where to go.
      const bookingId = describing ? journey.bookingId : null;
      const professionalId = describing ? journey.professionalId : null;
      setLastSave({ cardId: plan.card.id });
      review.clear();
      flow.dispatch({ type: "reset" });
      go({ view: "saved", cardId: plan.card.id, bookingId, professionalId }, { replace: true });
      return;
    }
    if (result.status === "changed") {
      setProblem("Your saved cards changed in another tab. Please try again.");
      return;
    }
    setProblem(
      <>
        {FAILURE_TEXT[result.reason]}
        {result.reason === "corrupted" ? (
          <>
            {" "}
            <Link
              to="/"
              search={searchForView("storage")}
              className="font-semibold text-primary underline"
            >
              Find out more
            </Link>
          </>
        ) : null}
      </>,
    );
  }

  // Save as soon as the plan is ready (after the review, where there is one), once.
  const attempted = useRef(false);
  useEffect(() => {
    if (reviewFirst) return;
    if (plan === null || attempted.current) return;
    attempted.current = true;
    save();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);

  useEffect(() => {
    if (problem !== null) problemRef.current?.focus();
  }, [problem]);

  const storageBlocked = cards.state.status === "unavailable" || cards.state.status === "corrupted";

  if (reviewFirst && !confirmed && problem === null && !storageBlocked && plan !== null) {
    const booking = findBooking(journey.bookingId);
    const professional = booking === null ? null : professionalFor(booking);
    return (
      <div className="space-y-6">
        <div>
          <ScreenHeading>Review your Preference Card</ScreenHeading>
          <p className="mt-2 text-lg text-muted-foreground">
            {professional !== null
              ? `What you liked about ${professional.name}. Save it to find someone similar.`
              : "Save it to find someone similar."}
          </p>
        </div>
        <SavedCard card={plan.card} />
        <button
          type="button"
          onClick={() => {
            setConfirmed(true);
            save();
          }}
          className={cn(actionClass.primary, "w-full")}
        >
          Save Preference Card
        </button>
      </div>
    );
  }

  if (problem === null && !storageBlocked) {
    return (
      <div aria-busy="true">
        <ScreenHeading>Saving your card…</ScreenHeading>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ScreenHeading>Your card wasn't saved</ScreenHeading>
      <div
        ref={problemRef}
        tabIndex={-1}
        role="alert"
        className="rounded-xl bg-alert-surface p-4 leading-relaxed text-alert outline-none"
      >
        {problem ?? (
          <>
            Saving isn't possible in this browser right now.{" "}
            <Link
              to="/"
              search={searchForView("storage")}
              className="font-semibold text-primary underline"
            >
              Find out more
            </Link>
          </>
        )}
      </div>
      <button
        type="button"
        disabled={plan === null || storageBlocked}
        onClick={save}
        className={cn(actionClass.primary, "w-full")}
      >
        Try again
      </button>
    </div>
  );
}
