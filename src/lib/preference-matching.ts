import type { PreferenceCard, PreferenceItem, SampleProfessional } from "@/data/sample";

/**
 * Matching uses only the customer's preferences and the service category. The input
 * type deliberately excludes `preferredProfessional`, so a card's professional link
 * can never influence which professionals are suggested.
 */
export type MatchableCard = Pick<PreferenceCard, "category" | "preferences">;

export interface ProfessionalMatch {
  professional: SampleProfessional;
  /** The customer's preferences that this professional's tags cover. */
  matchedPreferences: PreferenceItem[];
}

function normalise(text: string): string {
  return text
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function containsPhrase(haystack: string, needle: string): boolean {
  if (needle.length === 0 || haystack.length === 0) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

// Words that turn a phrase into "not this": "no strong smell", "avoid scented products".
const NEGATING_PREFIX = /^(?:no|not|avoid|without|non|never|dont|don t|do not)\s+/u;

/**
 * What a preference asks to avoid, normalised, or null when it asks for something. An item
 * marked `avoid` names it in its quote (or its label after "Avoid"); an older or typed item
 * can say it in its label ("No hair products").
 */
function avoidedSubject(preference: PreferenceItem): string | null {
  const label = normalise(preference.label);
  if (preference.avoid === true) {
    const quote = normalise(preference.quote);
    return quote.length > 0 ? quote : label.replace(NEGATING_PREFIX, "");
  }
  return NEGATING_PREFIX.test(label) ? label.replace(NEGATING_PREFIX, "") : null;
}

/** "no strong smell" → { negated: true, subject: "strong smell" }. */
function readTag(tag: string): { negated: boolean; subject: string } {
  const normalised = normalise(tag);
  const negated = NEGATING_PREFIX.test(normalised);
  return { negated, subject: negated ? normalised.replace(NEGATING_PREFIX, "") : normalised };
}

/** How one tag relates to one preference: it covers it, contradicts it, or neither. */
function relate(preference: PreferenceItem, tag: string): "covers" | "contradicts" | "none" {
  const { negated, subject } = readTag(tag);
  if (subject.length === 0) return "none";
  const avoided = avoidedSubject(preference);
  if (avoided !== null) {
    if (avoided.length === 0) return "none";
    const same = containsPhrase(subject, avoided) || containsPhrase(avoided, subject);
    if (!same) return "none";
    // A tag that offers what the customer avoids contradicts them; "no …" honours it.
    return negated ? "covers" : "contradicts";
  }
  const label = normalise(preference.label);
  const quote = normalise(preference.quote);
  // The whole tag must appear in the customer's own words, so a vague preference
  // ("pressure") never claims a specific match ("medium pressure").
  const mentioned = containsPhrase(label, subject) || containsPhrase(quote, subject);
  if (!mentioned) return "none";
  return negated ? "contradicts" : "covers";
}

export interface ProfessionalAssessment extends ProfessionalMatch {
  /** The customer's preferences that this professional's tags contradict ("avoid" ones too). */
  conflicts: PreferenceItem[];
}

/**
 * Every professional in the card's category, with the preferences their tags cover and the
 * ones they contradict: nothing is invented, and no one is hidden. Professionals with no
 * conflict come first, then the most matches, then rating, then name.
 */
export function assessProfessionals(
  card: MatchableCard,
  professionals: readonly SampleProfessional[],
): ProfessionalAssessment[] {
  return professionals
    .filter((professional) => professional.category === card.category)
    .map((professional) => ({
      professional,
      matchedPreferences: card.preferences.filter((preference) =>
        professional.tags.some((tag) => relate(preference, tag) === "covers"),
      ),
      conflicts: card.preferences.filter((preference) =>
        professional.tags.some((tag) => relate(preference, tag) === "contradicts"),
      ),
    }))
    .sort(
      (a, b) =>
        a.conflicts.length - b.conflicts.length ||
        b.matchedPreferences.length - a.matchedPreferences.length ||
        b.professional.rating - a.professional.rating ||
        a.professional.name.localeCompare(b.professional.name),
    );
}

/**
 * Returns professionals in the card's category (all have sample slots in the next 48
 * hours) whose tags cover at least one of the customer's preferences and contradict none
 * of them (a professional tagged "deep
 * tissue" is never suggested to someone who wants to avoid deep tissue), best match first
 * (then by rating, then by name). Only the same words count: synonyms are not understood.
 */
export function matchProfessionals(
  card: MatchableCard,
  professionals: readonly SampleProfessional[],
): ProfessionalMatch[] {
  return professionals
    .filter((professional) => professional.category === card.category)
    .filter(
      (professional) =>
        !card.preferences.some((preference) =>
          professional.tags.some((tag) => relate(preference, tag) === "contradicts"),
        ),
    )
    .map((professional) => ({
      professional,
      matchedPreferences: card.preferences.filter((preference) =>
        professional.tags.some((tag) => relate(preference, tag) === "covers"),
      ),
    }))
    .filter((match) => match.matchedPreferences.length > 0)
    .sort(
      (a, b) =>
        b.matchedPreferences.length - a.matchedPreferences.length ||
        b.professional.rating - a.professional.rating ||
        a.professional.name.localeCompare(b.professional.name),
    );
}
