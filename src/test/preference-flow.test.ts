import { describe, expect, it } from "vitest";

import { MAX_MESSAGE_LENGTH, type ExtractionResult } from "@/lib/extraction-contract";
import {
  INITIAL_FLOW_STATE,
  flowReducer,
  outcomeFromResult,
  planSubmission,
  type CaptureInput,
  type FlowAction,
  type FlowState,
} from "@/lib/preference-flow";

function run(actions: FlowAction[], state: FlowState = INITIAL_FLOW_STATE): FlowState {
  return actions.reduce(flowReducer, state);
}

const startDescribe: FlowAction = { type: "start", entry: "describe" };
const startBooking: FlowAction = {
  type: "start",
  entry: "recent_booking",
  category: "Spa",
  bookingId: "booking-spa",
};
const spaMessage = "Medium pressure worked well, and I liked that you started with my feet.";

const cardResult: Extract<ExtractionResult, { status: "ok" }> = {
  status: "ok",
  mode: "ai",
  decidedBy: "ai_model",
  route: "card",
  category: "Spa",
  preferences: [{ kind: "preference", quote: "Medium pressure", label: "Medium pressure" }],
};

function describeInput(overrides: Partial<CaptureInput> = {}): CaptureInput {
  return {
    entry: "describe",
    category: "Spa",
    rating: null,
    message: spaMessage,
    bookingId: null,
    ...overrides,
  };
}

describe("planSubmission", () => {
  it("sends a trimmed message with no rating for the describe entry point", () => {
    expect(planSubmission(describeInput({ message: `  ${spaMessage}  ` }))).toEqual({
      kind: "request",
      request: { message: spaMessage, rating: null, categoryHint: "Spa" },
    });
  });

  it("never sends a rating from the describe entry point", () => {
    const plan = planSubmission(describeInput({ rating: 5 }));
    expect(plan.kind === "request" && plan.request.rating).toBeNull();
  });

  it("requires a category and a message", () => {
    expect(planSubmission(describeInput({ category: null, message: "   " }))).toEqual({
      kind: "invalid",
      issues: ["category_required", "message_required"],
    });
  });

  it("rejects a message over the limit after trimming", () => {
    const long = "a".repeat(MAX_MESSAGE_LENGTH + 1);
    expect(planSubmission(describeInput({ message: long }))).toEqual({
      kind: "invalid",
      issues: ["message_too_long"],
    });
    expect(
      planSubmission(describeInput({ message: ` ${"a".repeat(MAX_MESSAGE_LENGTH)} ` })).kind,
    ).toBe("request");
  });

  it("requires a valid rating for a recent booking", () => {
    const booking = describeInput({ entry: "recent_booking", bookingId: "booking-spa" });
    expect(planSubmission(booking)).toEqual({ kind: "invalid", issues: ["rating_required"] });
    expect(planSubmission({ ...booking, rating: 6 })).toEqual({
      kind: "invalid",
      issues: ["rating_invalid"],
    });
    expect(planSubmission({ ...booking, rating: 4.5 })).toEqual({
      kind: "invalid",
      issues: ["rating_invalid"],
    });
  });

  it.each([1, 2])(
    "routes a %i-star recent booking to safety locally, with or without words",
    (rating) => {
      const booking = describeInput({ entry: "recent_booking", rating, bookingId: "b" });
      expect(planSubmission(booking)).toEqual({ kind: "local_safety" });
      expect(planSubmission({ ...booking, message: "" })).toEqual({ kind: "local_safety" });
    },
  );

  it("sends the rating with a 3-star recent booking", () => {
    const booking = describeInput({ entry: "recent_booking", rating: 3, bookingId: "b" });
    expect(planSubmission(booking)).toEqual({
      kind: "request",
      request: { message: spaMessage, rating: 3, categoryHint: "Spa" },
    });
  });

  it("sends the rating with a 4- or 5-star recent booking", () => {
    const booking = describeInput({ entry: "recent_booking", rating: 4, bookingId: "b" });
    expect(planSubmission(booking)).toEqual({
      kind: "request",
      request: { message: spaMessage, rating: 4, categoryHint: "Spa" },
    });
  });
});

describe("outcomeFromResult", () => {
  it("leads a card result to review, keeping the mode the result reports", () => {
    expect(outcomeFromResult(cardResult)).toEqual({
      kind: "review",
      mode: "ai",
      decidedBy: "ai_model",
      category: "Spa",
      preferences: [{ kind: "preference", quote: "Medium pressure", label: "Medium pressure" }],
    });
  });

  it("treats a card route with no preferences as nothing found", () => {
    expect(outcomeFromResult({ ...cardResult, preferences: [] })).toEqual({
      kind: "no_preferences",
      mode: "ai",
    });
  });

  it.each([
    ["safety", { kind: "safety", mode: "ai", decidedBy: "ai_model" }],
    ["out_of_scope", { kind: "out_of_scope", mode: "ai" }],
    ["no_preferences", { kind: "no_preferences", mode: "ai" }],
  ] as const)("maps the %s route", (route, expected) => {
    expect(outcomeFromResult({ ...cardResult, route, preferences: [] })).toEqual(expected);
  });

  it("maps every non-ok status to its own honest outcome", () => {
    expect(
      outcomeFromResult({
        status: "ai_unavailable",
        mode: "ai",
        reason: "timeout",
        retryable: true,
      }),
    ).toEqual({ kind: "ai_unavailable", mode: "ai", reason: "timeout", retryable: true });
    expect(outcomeFromResult({ status: "invalid_response", mode: "ai" })).toEqual({
      kind: "invalid_response",
      mode: "ai",
    });
    expect(outcomeFromResult({ status: "invalid_input", mode: "ai" })).toEqual({
      kind: "invalid_input",
      mode: "ai",
    });
  });
});

describe("flowReducer", () => {
  it("starts an empty describe draft, optionally with a category", () => {
    expect(run([startDescribe])).toEqual({
      status: "editing",
      input: { entry: "describe", category: null, rating: null, message: "", bookingId: null },
    });
    expect(run([{ type: "start", entry: "describe", category: "Kitchen cleaning" }])).toMatchObject(
      {
        input: { category: "Kitchen cleaning" },
      },
    );
  });

  it("starts a recent-booking draft fixed to the booking's category", () => {
    const state = run([startBooking, { type: "edit", patch: { category: "Kitchen cleaning" } }]);
    expect(state).toMatchObject({
      status: "editing",
      input: { entry: "recent_booking", category: "Spa", bookingId: "booking-spa", rating: null },
    });
  });

  it("never attaches a rating to the describe entry point", () => {
    const state = run([startDescribe, { type: "edit", patch: { rating: 2, message: "hi" } }]);
    expect(state).toMatchObject({ input: { rating: null, message: "hi" } });
  });

  it("ignores edits when no draft is being edited", () => {
    expect(run([{ type: "edit", patch: { message: "x" } }])).toBe(INITIAL_FLOW_STATE);
  });

  it("stays in editing when the input is invalid", () => {
    const editing = run([startDescribe]);
    expect(flowReducer(editing, { type: "submit", requestId: 1 })).toBe(editing);
  });

  it("goes straight to safety for a low rating, without a request", () => {
    const state = run([
      startBooking,
      { type: "edit", patch: { rating: 2 } },
      { type: "submit", requestId: 1 },
    ]);
    expect(state).toMatchObject({
      status: "done",
      outcome: { kind: "safety", mode: null, decidedBy: "rating" },
    });
  });

  it("submits, then shows the outcome of the matching result", () => {
    const submitting = run([
      { type: "start", entry: "describe", category: "Spa" },
      { type: "edit", patch: { message: spaMessage } },
      { type: "submit", requestId: 7 },
    ]);
    expect(submitting).toMatchObject({ status: "submitting", requestId: 7 });

    const done = flowReducer(submitting, { type: "result", requestId: 7, result: cardResult });
    expect(done).toMatchObject({ status: "done", outcome: { kind: "review", mode: "ai" } });
  });

  it("ignores a stale result or failure for another request", () => {
    const submitting = run([
      { type: "start", entry: "describe", category: "Spa" },
      { type: "edit", patch: { message: spaMessage } },
      { type: "submit", requestId: 2 },
    ]);
    expect(flowReducer(submitting, { type: "result", requestId: 1, result: cardResult })).toBe(
      submitting,
    );
    expect(flowReducer(submitting, { type: "request_failed", requestId: 1 })).toBe(submitting);
  });

  it("ignores a second submit while a request is in flight", () => {
    const submitting = run([
      { type: "start", entry: "describe", category: "Spa" },
      { type: "edit", patch: { message: spaMessage } },
      { type: "submit", requestId: 1 },
    ]);
    expect(flowReducer(submitting, { type: "submit", requestId: 2 })).toBe(submitting);
  });

  it("reports a failed request honestly, with no mode", () => {
    const state = run([
      { type: "start", entry: "describe", category: "Spa" },
      { type: "edit", patch: { message: spaMessage } },
      { type: "submit", requestId: 1 },
      { type: "request_failed", requestId: 1 },
    ]);
    expect(state).toMatchObject({ status: "done", outcome: { kind: "request_failed" } });
  });

  it("lets the customer go back and edit their own words after any outcome", () => {
    const state = run([
      { type: "start", entry: "describe", category: "Spa" },
      { type: "edit", patch: { message: spaMessage } },
      { type: "submit", requestId: 1 },
      {
        type: "result",
        requestId: 1,
        result: { status: "ai_unavailable", mode: "ai", reason: "timeout", retryable: true },
      },
      { type: "edit_again" },
    ]);
    expect(state).toEqual({
      status: "editing",
      input: {
        entry: "describe",
        category: "Spa",
        rating: null,
        message: spaMessage,
        bookingId: null,
      },
      // The failure is shown inline under the customer's own words.
      notice: { kind: "failed", retryable: true, reason: "timeout" },
    });
  });

  it("returns vague words to the capture screen with a needs-detail notice", () => {
    const state = run([
      { type: "start", entry: "describe", category: "Spa" },
      { type: "edit", patch: { message: "Good experience." } },
      { type: "submit", requestId: 1 },
      {
        type: "result",
        requestId: 1,
        result: { ...cardResult, route: "no_preferences", preferences: [] },
      },
      { type: "edit_again" },
    ]);
    expect(state).toMatchObject({
      status: "editing",
      input: { message: "Good experience." },
      notice: { kind: "needs_detail" },
    });
    // Editing the words clears the notice.
    expect(
      flowReducer(state, { type: "edit", patch: { message: "Gentle pressure" } }),
    ).not.toHaveProperty("notice");
  });

  it("resets to idle from any state", () => {
    expect(run([startBooking, { type: "reset" }])).toBe(INITIAL_FLOW_STATE);
  });
});
