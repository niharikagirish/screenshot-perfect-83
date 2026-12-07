import type { ExtractionCategory } from "@/data/sample";

export type PreferenceKind = "preference" | "timing" | "frequency";

export interface ExtractedPreference {
  kind: PreferenceKind;
  quote: string;
}

export type CaptureRoute = "safety" | "out_of_scope" | "no_preferences" | "card";

export interface CaptureDecision {
  route: CaptureRoute;
  preferences: ExtractedPreference[];
}

export function isGroundedQuote(sourceText: string, quote: string): boolean {
  return quote.length > 0 && quote.trim() === quote && sourceText.includes(quote);
}

export function keepGroundedPreferences(
  sourceText: string,
  preferences: readonly ExtractedPreference[],
): ExtractedPreference[] {
  const seen = new Set<string>();
  const grounded: ExtractedPreference[] = [];

  for (const preference of preferences) {
    if (!isGroundedQuote(sourceText, preference.quote)) continue;
    const key = `${preference.kind}:${preference.quote}`;
    if (seen.has(key)) continue;
    seen.add(key);
    grounded.push(preference);
  }

  return grounded;
}

export function decideCaptureRoute({
  rating,
  isComplaint,
  category,
  message,
  preferences,
}: {
  rating: number;
  isComplaint: boolean;
  category: ExtractionCategory;
  message: string;
  preferences: readonly ExtractedPreference[];
}): CaptureDecision {
  if (rating <= 3 || isComplaint) {
    return { route: "safety", preferences: [] };
  }

  if (category === "out_of_scope") {
    return { route: "out_of_scope", preferences: [] };
  }

  const groundedPreferences = keepGroundedPreferences(message, preferences);
  if (groundedPreferences.length === 0) {
    return { route: "no_preferences", preferences: [] };
  }

  return { route: "card", preferences: groundedPreferences };
}