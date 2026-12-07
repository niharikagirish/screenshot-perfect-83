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

function preferenceMatchesTag(preference: PreferenceItem, tag: string): boolean {
  const normalisedTag = normalise(tag);
  const label = normalise(preference.label);
  const quote = normalise(preference.quote);
  // The whole tag must appear in the customer's own words, so a vague preference
  // ("pressure") never claims a specific match ("medium pressure").
  return containsPhrase(label, normalisedTag) || containsPhrase(quote, normalisedTag);
}

/**
 * Returns available professionals in the card's category whose tags cover at least one
 * of the customer's preferences, best match first (then by rating, then by name).
 */
export function matchProfessionals(
  card: MatchableCard,
  professionals: readonly SampleProfessional[],
): ProfessionalMatch[] {
  return professionals
    .filter(
      (professional) =>
        professional.category === card.category && professional.availabilityStatus === "available",
    )
    .map((professional) => ({
      professional,
      matchedPreferences: card.preferences.filter((preference) =>
        professional.tags.some((tag) => preferenceMatchesTag(preference, tag)),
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
