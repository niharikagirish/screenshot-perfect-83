import { EVALUATION_CASES, type ServiceCategory } from "@/data/sample";
import type { ModelExtraction } from "@/lib/extraction-contract";
import type { PreferenceKind } from "@/lib/preference-domain";

/**
 * Demo mode: predefined sample responses for the exact sample phrases below.
 *
 * Used only when the server confirms that the AI key is unavailable. These responses
 * are written from the evaluation cases' expected answers: they are NOT AI output and
 * say nothing about AI quality. Any other text is unsupported in demo mode; there is
 * deliberately no keyword-based guessing.
 */
export interface DemoSample {
  id: string;
  categoryHint: ServiceCategory;
  message: string;
  response: ModelExtraction;
}

// Quotes in the evaluation cases that describe timing or frequency rather than a
// service preference.
const QUOTE_KINDS: Readonly<Record<string, PreferenceKind>> = {
  "Saturday mornings": "timing",
  "every four weeks": "frequency",
};

export const DEMO_SAMPLES: readonly DemoSample[] = EVALUATION_CASES.map((evaluationCase) => ({
  id: evaluationCase.id,
  categoryHint: evaluationCase.categoryHint,
  message: evaluationCase.message,
  response: {
    category: evaluationCase.expectedCategory,
    isComplaint: evaluationCase.expectedComplaint,
    complaintQuote: evaluationCase.expectedComplaintQuote,
    preferences: evaluationCase.expectedQuotes.map((quote) => ({
      kind: QUOTE_KINDS[quote] ?? "preference",
      quote,
    })),
  },
}));

/** Exact match on the trimmed message and the category; returns null for anything else. */
export function findDemoSample(message: string, categoryHint: ServiceCategory): DemoSample | null {
  return (
    DEMO_SAMPLES.find(
      (sample) => sample.message === message && sample.categoryHint === categoryHint,
    ) ?? null
  );
}
