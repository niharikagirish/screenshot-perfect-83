import type { ExtractionCategory } from "@/data/sample";

/**
 * - preference: how the customer wants the service done ("gentle pressure").
 * - avoid: something the customer explicitly does not want ("strong pressure" in "I don't
 *   like strong pressure"). This is a preference, not a complaint.
 * - timing / frequency: when, and how often.
 */
export type PreferenceKind = "preference" | "avoid" | "timing" | "frequency";

export interface ExtractedPreference {
  kind: PreferenceKind;
  quote: string;
}

export type CaptureRoute = "safety" | "out_of_scope" | "no_preferences" | "card";

export interface CaptureDecision {
  route: CaptureRoute;
  preferences: ExtractedPreference[];
}

// A letter, combining mark (e.g. Devanagari vowel signs) or digit.
const WORD_CHAR = /[\p{L}\p{M}\p{N}]/u;
// An apostrophe or hyphen between word characters is part of the word ("don't",
// "fragrance-free"), so a quote cannot start or end beside one.
const INNER_JOINER = /['’\-‐]/u;

// Negation scope ends at punctuation or at a contrastive conjunction. "and"/"aur" are
// deliberately not boundaries: in "no oil and perfume" the negation can carry over, so a
// quote after "and" is checked against the earlier negation (it may be dropped, never inverted).
// "and"/"or"/"then" starts a new clause only before a new instruction verb ("avoid strong
// fragrances and ask before changing the pressure"); otherwise a negation carries over the
// list ("no oil and perfume" avoids both).
const CLAUSE_BOUNDARY =
  /[.,;:!?।|()\n]|\s[–—-]\s|\b(?:but|however|although|though|whereas|lekin|magar|balki)\b|\b(?:and|or|then)\s+(?=(?:please\s+)?(?:ask|use|start|begin|finish|end|keep|bring|make|give|try|let|call|check|clean|focus|spend|wear|play|put|leave|take|apply|tell|work|go)\b)|(?:लेकिन|मगर|बल्कि|किंतु|परंतु)/giu;

// Negators that change the meaning of words that follow them (English and Hindi).
const PRECEDING_NEGATORS = new Set([
  "not",
  "no",
  "never",
  "cannot",
  "without",
  "none",
  "neither",
  "nor",
  "avoid",
  "skip",
  "dislike",
  "hate",
  "नहीं",
  "न",
  "मत",
  "बिना",
  "nahi",
  "nahin",
  "nhi",
  "bina",
]);
// Hindi and romanised Hindi usually place the negator after the words it negates
// ("तेज़ मसाज नहीं चाहिए"). English negators are not checked after the quote.
const FOLLOWING_NEGATORS = new Set(["नहीं", "न", "मत", "nahi", "nahin", "nhi", "mat"]);

function isWordChar(character: string | undefined): boolean {
  return character !== undefined && WORD_CHAR.test(character);
}

function isWordBoundary(text: string, index: number): boolean {
  const before = text[index - 1];
  const after = text[index];
  if (isWordChar(before) && isWordChar(after)) return false;
  if (after !== undefined && INNER_JOINER.test(after)) {
    if (isWordChar(before) && isWordChar(text[index + 1])) return false;
  }
  if (before !== undefined && INNER_JOINER.test(before)) {
    if (isWordChar(text[index - 2]) && isWordChar(after)) return false;
  }
  return true;
}

function words(text: string): string[] {
  return text
    .toLocaleLowerCase()
    .replace(/’/gu, "'")
    .split(/[^\p{L}\p{M}\p{N}']+/u)
    .filter((word) => word.length > 0);
}

function isNegator(word: string, negators: ReadonlySet<string>): boolean {
  return negators.has(word) || (negators === PRECEDING_NEGATORS && word.endsWith("n't"));
}

/** Text from the last clause boundary before `index` up to `index`. */
function clauseBefore(text: string, index: number): string {
  // Scan the whole text: a boundary can depend on the words after it (see CLAUSE_BOUNDARY).
  let start = 0;
  for (const match of text.matchAll(CLAUSE_BOUNDARY)) {
    const end = match.index + match[0].length;
    if (end > index) break;
    start = end;
  }
  return text.slice(start, index);
}

/** Text from `index` up to the next clause boundary. */
function clauseAfter(text: string, index: number): string {
  const tail = text.slice(index);
  const boundary = new RegExp(CLAUSE_BOUNDARY.source, CLAUSE_BOUNDARY.flags).exec(tail);
  return boundary === null ? tail : tail.slice(0, boundary.index);
}

/** True when negation in the quote's own clause, outside the quote, would change its meaning. */
function isNegatedInContext(text: string, start: number, end: number): boolean {
  const before = words(clauseBefore(text, start));
  const negatedBefore = before.some(
    (word, index) =>
      isNegator(word, PRECEDING_NEGATORS) &&
      // "not only" and "not just" add emphasis; they do not negate.
      !(word === "not" && (before[index + 1] === "only" || before[index + 1] === "just")),
  );
  if (negatedBefore) return true;
  return words(clauseAfter(text, end)).some((word) => isNegator(word, FOLLOWING_NEGATORS));
}

/**
 * A quote is grounded when it is non-empty, trimmed and appears exactly in the customer's
 * text at word boundaries, and negation in the same clause (outside the quote) does not
 * change its meaning. A quote that includes its own negation ("don't like deep tissue")
 * keeps its meaning and is accepted.
 */
export function isGroundedQuote(sourceText: string, quote: string): boolean {
  if (quote.length === 0 || quote.trim() !== quote) return false;

  for (
    let start = sourceText.indexOf(quote);
    start !== -1;
    start = sourceText.indexOf(quote, start + 1)
  ) {
    const end = start + quote.length;
    if (!isWordBoundary(sourceText, start) || !isWordBoundary(sourceText, end)) continue;
    if (isNegatedInContext(sourceText, start, end)) continue;
    return true;
  }
  return false;
}

/**
 * An avoid quote names the thing to avoid ("strong pressure"). It is grounded when it
 * appears exactly in the customer's text at word boundaries AND the customer negated it in
 * the same clause ("I don't like strong pressure", "avoid scented products"). So a model can
 * never turn something the customer asked for into something to avoid.
 */
export function isGroundedAvoidQuote(sourceText: string, quote: string): boolean {
  if (quote.length === 0 || quote.trim() !== quote) return false;

  for (
    let start = sourceText.indexOf(quote);
    start !== -1;
    start = sourceText.indexOf(quote, start + 1)
  ) {
    const end = start + quote.length;
    if (!isWordBoundary(sourceText, start) || !isWordBoundary(sourceText, end)) continue;
    if (isNegatedInContext(sourceText, start, end)) return true;
  }
  return false;
}

export function keepGroundedPreferences(
  sourceText: string,
  preferences: readonly ExtractedPreference[],
): ExtractedPreference[] {
  const seen = new Set<string>();
  const grounded: ExtractedPreference[] = [];

  for (const preference of preferences) {
    const isGrounded =
      preference.kind === "avoid"
        ? isGroundedAvoidQuote(sourceText, preference.quote)
        : isGroundedQuote(sourceText, preference.quote);
    if (!isGrounded) continue;
    const key = `${preference.kind}:${preference.quote}`;
    if (seen.has(key)) continue;
    seen.add(key);
    grounded.push(preference);
  }

  return grounded;
}

/**
 * Ratings at or below this (1–2 stars) go to the Sorry screen and are never sent to the
 * model. 3–5 stars are invited to make a Preference Card.
 */
export const LOW_RATING_MAX = 2;

export function decideCaptureRoute({
  rating,
  isComplaint,
  category,
  message,
  preferences,
}: {
  /** Star rating from 1 to 5, or null when the entry point has no rating step. */
  rating: number | null;
  isComplaint: boolean;
  category: ExtractionCategory;
  message: string;
  preferences: readonly ExtractedPreference[];
}): CaptureDecision {
  // Safety first: a low rating or any complaint discards every preference candidate.
  if ((rating !== null && rating <= LOW_RATING_MAX) || isComplaint) {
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
