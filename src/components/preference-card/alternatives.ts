import { SAMPLE_PROFESSIONALS, type PreferenceCard, type SampleProfessional } from "@/data/sample";
import { matchProfessionals } from "@/lib/preference-matching";

/** Alternatives shown, so the list stays easy to scan. */
const MAX_ALTERNATIVES = 2;

export interface Alternative {
  professional: SampleProfessional;
  /** Preferences matched, from the matcher; null when there is no card to match against. */
  matched: number | null;
}

/**
 * With a card: up to two professionals from the existing matcher (a preference only counts
 * when the profile supports it, and never when it contradicts an avoid preference).
 * `excludeId` hides the customer's own professional, shown above; it never affects matching.
 */
export function preferenceAlternatives(
  card: PreferenceCard,
  excludeId: string | null,
): Alternative[] {
  return matchProfessionals(card, SAMPLE_PROFESSIONALS)
    .filter((match) => match.professional.id !== excludeId)
    .slice(0, MAX_ALTERNATIVES)
    .map((match) => ({
      professional: match.professional,
      matched: match.matchedPreferences.length,
    }));
}

/**
 * Without a card: up to two professionals for the same service, by rating. No preference
 * is invented and no match count is shown.
 */
export function serviceAlternatives(
  category: SampleProfessional["category"],
  excludeId: string | null,
): Alternative[] {
  return SAMPLE_PROFESSIONALS.filter(
    (professional) => professional.category === category && professional.id !== excludeId,
  )
    .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name))
    .slice(0, MAX_ALTERNATIVES)
    .map((professional) => ({ professional, matched: null }));
}
