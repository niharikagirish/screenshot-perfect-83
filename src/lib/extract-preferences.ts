import { findDemoSample } from "@/data/demo-responses";
import { detectComplaintSignals } from "@/lib/complaint-signals";
import {
  extractionRequestSchema,
  labelFromQuote,
  modelExtractionSchema,
  type DecisionSource,
  type ExtractionRequest,
  type ExtractionResult,
  type ModelCallOutcome,
} from "@/lib/extraction-contract";
import { decideCaptureRoute } from "@/lib/preference-domain";

/**
 * How extraction runs. The server chooses the mode: "demo" only when it has confirmed
 * that no AI key is configured. An AI failure never falls back to demo mode.
 */
export type ExtractionDeps =
  | { mode: "demo" }
  | { mode: "ai"; callModel: (request: ExtractionRequest) => Promise<ModelCallOutcome> };

function safetyResult(
  request: ExtractionRequest,
  mode: ExtractionDeps["mode"],
  decidedBy: DecisionSource,
): ExtractionResult {
  return {
    status: "ok",
    mode,
    decidedBy,
    route: "safety",
    category: request.categoryHint,
    preferences: [],
  };
}

export async function runExtraction(
  rawInput: unknown,
  deps: ExtractionDeps,
): Promise<ExtractionResult> {
  const { mode } = deps;

  const parsedInput = extractionRequestSchema.safeParse(rawInput);
  if (!parsedInput.success) return { status: "invalid_input", mode };
  const request = parsedInput.data;

  // Local safety rules run first: a low rating or a clear complaint signal never
  // reaches the model or a sample response.
  if (request.rating !== null && request.rating <= 3) {
    return safetyResult(request, mode, "rating");
  }
  if (detectComplaintSignals(request.message).detected) {
    return safetyResult(request, mode, "complaint_signal");
  }

  let output: unknown;
  let decidedBy: DecisionSource;

  if (deps.mode === "demo") {
    const sample = findDemoSample(request.message, request.categoryHint);
    if (sample === null) return { status: "demo_unsupported", mode: "demo" };
    output = sample.response;
    decidedBy = "demo_sample";
  } else {
    let outcome: ModelCallOutcome;
    try {
      outcome = await deps.callModel(request);
    } catch {
      outcome = { ok: false, failure: "unknown", retryable: true };
    }
    if (!outcome.ok) {
      if (outcome.failure === "invalid_json") return { status: "invalid_response", mode: "ai" };
      return {
        status: "ai_unavailable",
        mode: "ai",
        reason: outcome.failure,
        retryable: outcome.retryable,
      };
    }
    output = outcome.output;
    decidedBy = "ai_model";
  }

  const parsedOutput = modelExtractionSchema.safeParse(output);
  if (!parsedOutput.success) return { status: "invalid_response", mode };
  const extraction = parsedOutput.data;

  // Contradictory complaint output is treated as a complaint: any complaint quote, even
  // with isComplaint false, routes to safety. Safety is decided before the category check.
  const isComplaint = extraction.isComplaint || extraction.complaintQuote.trim().length > 0;
  if (isComplaint) return safetyResult(request, mode, decidedBy);

  // An in-scope category that differs from the customer's own category is not trusted:
  // preferences are never stored under a category the customer did not choose.
  if (extraction.category !== "out_of_scope" && extraction.category !== request.categoryHint) {
    return { status: "invalid_response", mode };
  }

  // Existing rules: complaint or low rating → safety; out of scope; exact-quote grounding.
  const decision = decideCaptureRoute({
    rating: request.rating,
    isComplaint,
    category: extraction.category,
    message: request.message,
    preferences: extraction.preferences,
  });

  return {
    status: "ok",
    mode,
    decidedBy,
    route: decision.route,
    category: request.categoryHint,
    preferences: decision.preferences.map((preference) => ({
      ...preference,
      label: labelFromQuote(preference.quote),
    })),
  };
}
