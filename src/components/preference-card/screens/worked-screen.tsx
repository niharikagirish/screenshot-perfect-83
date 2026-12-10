import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { examplesFor } from "@/data/example-phrases";
import { searchForView, type BookingId } from "@/lib/app-navigation";
import { optOutOfCardPrompt } from "@/lib/card-prompt-opt-out";
import type { CaptureIssue, CaptureNotice } from "@/lib/preference-flow";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { professionalFor } from "../booking-data";
import { CAPTURE_ISSUE_TEXT, isRetryNotice, noticeText } from "../capture-messages";
import { MessageField } from "../message-field";
import { ScreenHeading } from "../screen-heading";
import { actionClass } from "../styles";
import { useRatedBooking } from "../use-rated-booking";

const OPT_OUT_TOAST =
  "We won't ask after ratings again. You can still create a card from Your professionals.";

/** Entry A's follow-up when the words hold nothing to save (for example "nice"). */
const NEEDS_MORE_TEXT = "Tell us a little more.";

function entryANoticeText(notice: CaptureNotice): string {
  return notice.kind === "needs_detail" ? NEEDS_MORE_TEXT : noticeText(notice);
}

/**
 * Entry A, step 2 (after 3–5 stars): the optional Preference Card invitation, in the
 * customer's own words about what they liked. "Not now" leaves without a card.
 */
export function WorkedScreen({ bookingId }: { bookingId: BookingId | null }) {
  const { flow, go } = useApp();
  const [issues, setIssues] = useState<CaptureIssue[]>([]);
  const rated = useRatedBooking(bookingId);
  if (rated === null) return <p className="sr-only">Loading…</p>;
  const { booking, input, notice } = rated;
  const professional = professionalFor(booking);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const problems = flow.submit();
    setIssues(problems);
    if (problems.length === 0) go({ view: "result" });
  }

  const messageIssue = issues.find(
    (issue) => issue === "message_required" || issue === "message_too_long",
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <ScreenHeading>
        {professional !== null
          ? `What did you like about ${professional.name}?`
          : `What did you like about your ${booking.service.toLocaleLowerCase()}?`}
      </ScreenHeading>
      <MessageField
        label={
          professional !== null
            ? `Tell us what ${professional.name} did well.`
            : "Tell us what went well."
        }
        examples={examplesFor(booking.category)}
        value={input.message}
        onChange={(message) => {
          flow.dispatch({ type: "edit", patch: { message } });
        }}
        error={
          messageIssue !== undefined
            ? CAPTURE_ISSUE_TEXT[messageIssue]
            : notice !== undefined
              ? entryANoticeText(notice)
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
      <Link to="/" search={searchForView("home")} className={cn(actionClass.quiet, "w-full")}>
        Not now
      </Link>
      <button
        type="button"
        onClick={() => {
          optOutOfCardPrompt();
          go({ view: "home" });
          toast(OPT_OUT_TOAST);
        }}
        className="mx-auto block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Don't ask me again
      </button>
    </form>
  );
}
