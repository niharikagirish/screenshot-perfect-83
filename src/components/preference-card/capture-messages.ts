import type { CaptureIssue, CaptureNotice } from "@/lib/preference-flow";

/** Plain-language text for each capture problem. */
export const CAPTURE_ISSUE_TEXT: Record<CaptureIssue, string> = {
  category_required: "Choose the service this is about.",
  rating_required: "Choose a star rating first.",
  rating_invalid: "Choose a rating from 1 to 5 stars.",
  message_required: "Write a few words about how you like it done.",
  message_too_long: "That's a little long. Please keep it under 1,000 characters.",
};

/**
 * Shown under the customer's words when they come back to the capture screen after
 * submitting. Their words are kept, and nothing was saved.
 */
export function noticeText(notice: CaptureNotice): string {
  switch (notice.kind) {
    case "needs_detail":
      return "Tell us a little more. What should the next professional do the same way, or avoid?";
    case "out_of_scope":
      return "That sounds like a different service. Tell us about this one.";
    case "invalid_input":
      return "Please check what you wrote and try again.";
    case "failed":
      if (notice.retryable) {
        return "We couldn't build your card just now. Your words are still here. Please try again.";
      }
      return "AI isn't available for this app right now, so we couldn't build your card. Nothing was saved.";
  }
}

/** A failure the customer can retry with the same words: the button says "Try again". */
export function isRetryNotice(notice: CaptureNotice | undefined): boolean {
  return notice?.kind === "failed" && notice.retryable;
}
