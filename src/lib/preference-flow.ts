import { SERVICE_CATEGORIES, type ServiceCategory } from "@/data/sample";
import {
  MAX_MESSAGE_LENGTH,
  type AiFailureReason,
  type DecisionSource,
  type ExtractedPreferenceItem,
  type ExtractionMode,
  type ExtractionRequest,
  type ExtractionResult,
} from "@/lib/extraction-contract";
import { LOW_RATING_MAX } from "@/lib/preference-domain";

/**
 * The capture flow as a pure, typed state machine: what the customer has typed, whether
 * a request is in flight, and which outcome screen the result leads to.
 *
 * It never calls the server itself. The UI asks `planSubmission` what to do, dispatches
 * `submit`, sends the request when one is needed, and dispatches the result with the same
 * request id. Results for any other request id are ignored, so a slow, stale response
 * can never replace a newer one.
 */

/** Entry points that capture the customer's own words. */
export type CaptureEntry = "recent_booking" | "describe";

export interface CaptureInput {
  entry: CaptureEntry;
  category: ServiceCategory | null;
  /** 1–5 stars for a recent booking; always null for "describe", which has no rating step. */
  rating: number | null;
  message: string;
  /** The synthetic booking being rated, for "recent_booking" only. */
  bookingId: string | null;
}

export type FlowOutcome =
  | {
      kind: "review";
      /** The mode reported by the extraction result itself, never an earlier mode check. */
      mode: ExtractionMode;
      decidedBy: DecisionSource;
      category: ServiceCategory;
      preferences: ExtractedPreferenceItem[];
    }
  | {
      kind: "safety";
      /** Null when the local rating rule decided before any request was sent. */
      mode: ExtractionMode | null;
      decidedBy: DecisionSource;
    }
  | { kind: "out_of_scope"; mode: ExtractionMode }
  | { kind: "no_preferences"; mode: ExtractionMode }
  | { kind: "ai_unavailable"; mode: "ai"; reason: AiFailureReason; retryable: boolean }
  | { kind: "invalid_response"; mode: ExtractionMode }
  | { kind: "invalid_input"; mode: ExtractionMode }
  /** The request itself failed (offline, server error): no mode is known. */
  | { kind: "request_failed" };

/**
 * Why the customer is back on the capture screen after submitting: shown inline under
 * their words, which are kept. A complaint never becomes a notice (it goes to safety).
 */
export type CaptureNotice =
  | { kind: "needs_detail" }
  | { kind: "out_of_scope" }
  | {
      kind: "failed";
      retryable: boolean;
      reason: AiFailureReason | "invalid_response" | "request_failed";
    }
  | { kind: "invalid_input" };

export type FlowState =
  | { status: "idle" }
  | { status: "editing"; input: CaptureInput; notice?: CaptureNotice }
  | { status: "submitting"; input: CaptureInput; requestId: number }
  | { status: "done"; input: CaptureInput; outcome: FlowOutcome };

export type FlowAction =
  | { type: "start"; entry: "describe"; category?: ServiceCategory }
  | { type: "start"; entry: "recent_booking"; category: ServiceCategory; bookingId: string }
  | { type: "edit"; patch: Partial<Pick<CaptureInput, "category" | "rating" | "message">> }
  | { type: "submit"; requestId: number }
  | { type: "result"; requestId: number; result: ExtractionResult }
  | { type: "request_failed"; requestId: number }
  /** From an outcome back to the customer's own, still editable, words. */
  | { type: "edit_again" }
  | { type: "reset" };

export const INITIAL_FLOW_STATE: FlowState = { status: "idle" };

/** Ratings at or below this (1–2 stars) go to the Sorry screen, matching the server rule. */
export const SAFETY_RATING_THRESHOLD = LOW_RATING_MAX;

export type CaptureIssue =
  | "category_required"
  | "rating_required"
  | "rating_invalid"
  | "message_required"
  | "message_too_long";

export type SubmissionPlan =
  | { kind: "invalid"; issues: CaptureIssue[] }
  /** A low rating: show safety at once, without sending the customer's words anywhere. */
  | { kind: "local_safety" }
  | { kind: "request"; request: ExtractionRequest };

function isServiceCategory(value: unknown): value is ServiceCategory {
  return SERVICE_CATEGORIES.some((category) => category === value);
}

function isValidRating(rating: number): boolean {
  return Number.isInteger(rating) && rating >= 1 && rating <= 5;
}

/** Decides, without side effects, what submitting this input should do. */
export function planSubmission(input: CaptureInput): SubmissionPlan {
  const issues: CaptureIssue[] = [];

  if (input.entry === "recent_booking") {
    if (input.rating === null) issues.push("rating_required");
    else if (!isValidRating(input.rating)) issues.push("rating_invalid");
    else if (input.rating <= SAFETY_RATING_THRESHOLD) return { kind: "local_safety" };
  }

  if (!isServiceCategory(input.category)) issues.push("category_required");

  const message = input.message.trim();
  if (message.length === 0) issues.push("message_required");
  else if (message.length > MAX_MESSAGE_LENGTH) issues.push("message_too_long");

  if (issues.length > 0 || !isServiceCategory(input.category)) {
    return { kind: "invalid", issues };
  }

  return {
    kind: "request",
    request: {
      message,
      // The describe entry point has no rating step, so it never sends one.
      rating: input.entry === "recent_booking" ? input.rating : null,
      categoryHint: input.category,
    },
  };
}

/** Maps a server result to the outcome screen it leads to. */
export function outcomeFromResult(result: ExtractionResult): FlowOutcome {
  switch (result.status) {
    case "ok":
      switch (result.route) {
        case "safety":
          return { kind: "safety", mode: result.mode, decidedBy: result.decidedBy };
        case "out_of_scope":
          return { kind: "out_of_scope", mode: result.mode };
        case "no_preferences":
          return { kind: "no_preferences", mode: result.mode };
        case "card":
          // A card route with nothing to review is treated as "nothing found", never as an empty card.
          if (result.preferences.length === 0) {
            return { kind: "no_preferences", mode: result.mode };
          }
          return {
            kind: "review",
            mode: result.mode,
            decidedBy: result.decidedBy,
            category: result.category,
            preferences: result.preferences,
          };
      }
      break;
    case "ai_unavailable":
      return {
        kind: "ai_unavailable",
        mode: "ai",
        reason: result.reason,
        retryable: result.retryable,
      };
    case "invalid_response":
      return { kind: "invalid_response", mode: result.mode };
    case "invalid_input":
      return { kind: "invalid_input", mode: result.mode };
  }
  return { kind: "request_failed" };
}

/** The inline notice for an outcome that returns to the capture screen, or null. */
export function noticeFor(outcome: FlowOutcome): CaptureNotice | null {
  switch (outcome.kind) {
    case "no_preferences":
      return { kind: "needs_detail" };
    case "out_of_scope":
      return { kind: "out_of_scope" };
    case "ai_unavailable":
      return { kind: "failed", retryable: outcome.retryable, reason: outcome.reason };
    case "invalid_response":
      return { kind: "failed", retryable: true, reason: "invalid_response" };
    case "request_failed":
      return { kind: "failed", retryable: true, reason: "request_failed" };
    case "invalid_input":
      return { kind: "invalid_input" };
    case "review":
    case "safety":
      return null;
  }
}

function emptyInput(entry: CaptureEntry): CaptureInput {
  return { entry, category: null, rating: null, message: "", bookingId: null };
}

export function flowReducer(state: FlowState, action: FlowAction): FlowState {
  switch (action.type) {
    case "start": {
      const input =
        action.entry === "recent_booking"
          ? {
              ...emptyInput("recent_booking"),
              category: action.category,
              bookingId: action.bookingId,
            }
          : { ...emptyInput("describe"), category: action.category ?? null };
      return { status: "editing", input };
    }

    case "edit": {
      if (state.status !== "editing") return state;
      const patch = { ...action.patch };
      // The describe entry point has no rating step; a rating can never be attached to it.
      if (state.input.entry === "describe") delete patch.rating;
      // A recent booking's category is fixed by the booking.
      if (state.input.entry === "recent_booking") delete patch.category;
      return { status: "editing", input: { ...state.input, ...patch } };
    }

    case "submit": {
      if (state.status !== "editing") return state;
      const plan = planSubmission(state.input);
      if (plan.kind === "invalid") return state;
      if (plan.kind === "local_safety") {
        return {
          status: "done",
          input: state.input,
          outcome: { kind: "safety", mode: null, decidedBy: "rating" },
        };
      }
      return { status: "submitting", input: state.input, requestId: action.requestId };
    }

    case "result": {
      if (state.status !== "submitting" || state.requestId !== action.requestId) return state;
      return { status: "done", input: state.input, outcome: outcomeFromResult(action.result) };
    }

    case "request_failed": {
      if (state.status !== "submitting" || state.requestId !== action.requestId) return state;
      return { status: "done", input: state.input, outcome: { kind: "request_failed" } };
    }

    case "edit_again": {
      if (state.status !== "done") return state;
      const notice = noticeFor(state.outcome);
      return notice === null
        ? { status: "editing", input: state.input }
        : { status: "editing", input: state.input, notice };
    }

    case "reset":
      return INITIAL_FLOW_STATE;
  }
}
