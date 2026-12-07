import { z } from "zod";

import { SERVICE_CATEGORIES, type ServiceCategory } from "@/data/sample";
import type { CaptureRoute, PreferenceKind } from "@/lib/preference-domain";

export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_EXTRACTED_PREFERENCES = 12;
export const MAX_QUOTE_LENGTH = 200;

const PREFERENCE_KINDS = [
  "preference",
  "timing",
  "frequency",
] as const satisfies readonly PreferenceKind[];
const EXTRACTION_CATEGORIES = [...SERVICE_CATEGORIES, "out_of_scope"] as const;

/** What the browser sends. The message is trimmed before any check or model call. */
export const extractionRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
    /** 1–5 stars, or null when the entry point has no rating step. */
    rating: z.number().int().min(1).max(5).nullable(),
    categoryHint: z.enum(SERVICE_CATEGORIES),
  })
  .strict();

export type ExtractionRequest = z.infer<typeof extractionRequestSchema>;

/** The only shape accepted from the model (or from a demo sample response). */
export const modelExtractionSchema = z.object({
  category: z.enum(EXTRACTION_CATEGORIES),
  isComplaint: z.boolean(),
  complaintQuote: z.string().max(MAX_QUOTE_LENGTH),
  preferences: z
    .array(
      z.object({
        kind: z.enum(PREFERENCE_KINDS),
        quote: z.string().min(1).max(MAX_QUOTE_LENGTH),
      }),
    )
    .max(MAX_EXTRACTED_PREFERENCES),
});

export type ModelExtraction = z.infer<typeof modelExtractionSchema>;

export type ExtractionMode = "ai" | "demo";

export type AiFailureReason =
  | "not_configured"
  | "network"
  | "timeout"
  | "rate_limited"
  | "payment_required"
  | "rejected"
  | "upstream_error"
  | "unknown";

/** Result of one model call, as reported by the server-only gateway module. */
export type ModelCallOutcome =
  | { ok: true; output: unknown }
  | { ok: false; failure: "invalid_json" }
  | { ok: false; failure: AiFailureReason; retryable: boolean };

export interface ExtractedPreferenceItem {
  kind: PreferenceKind;
  /** Exact text from the customer's message. */
  quote: string;
  /** Display label derived from the quote only; never model-written. */
  label: string;
}

/**
 * What decided the outcome:
 * - rating / complaint_signal: local safety rules, before any model or sample lookup.
 * - ai_model: a real AI Gateway response.
 * - demo_sample: a predefined sample response. Not AI-generated.
 */
export type DecisionSource = "rating" | "complaint_signal" | "ai_model" | "demo_sample";

export type ExtractionResult =
  | {
      status: "ok";
      mode: ExtractionMode;
      decidedBy: DecisionSource;
      route: CaptureRoute;
      category: ServiceCategory;
      preferences: ExtractedPreferenceItem[];
    }
  | { status: "invalid_input"; mode: ExtractionMode }
  | { status: "demo_unsupported"; mode: "demo" }
  | { status: "ai_unavailable"; mode: "ai"; reason: AiFailureReason; retryable: boolean }
  | { status: "invalid_response"; mode: ExtractionMode };

/** Sentence-cases the customer's own words for display, adding nothing to them. */
export function labelFromQuote(quote: string): string {
  const first = quote.charAt(0);
  return first.toLocaleUpperCase() + quote.slice(1);
}
