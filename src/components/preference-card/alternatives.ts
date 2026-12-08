import { SAMPLE_PROFESSIONALS, type PreferenceCard, type SampleProfessional } from "@/data/sample";
import { assessProfessionals } from "@/lib/preference-matching";

/** Alternatives shown, so the list stays easy to scan. */
const MAX_ALTERNATIVES = 2;

export interface Alternative {
  professional: SampleProfessional;
  /** Preferences their profile covers. */
  matched: number;
  /** Preferences their profile contradicts, by label ("Avoid scented oils"). */
  conflicts: string[];
}

/**
 * "Someone like Priya": the other professionals for the same service (Anita and Meena for
 * Spa), up to two, each with a genuine count of the card's preferences their profile
 * covers and any it contradicts. No one is hidden for lacking a word match, and nothing is
 * invented. `excludeId` hides the customer's own professional; it never affects matching.
 */
export function preferenceAlternatives(
  card: PreferenceCard,
  excludeId: string | null,
): Alternative[] {
  return assessProfessionals(card, SAMPLE_PROFESSIONALS)
    .filter((item) => item.professional.id !== excludeId)
    .slice(0, MAX_ALTERNATIVES)
    .map((item) => ({
      professional: item.professional,
      matched: item.matchedPreferences.length,
      conflicts: item.conflicts.map((preference) => preference.label),
    }));
}

/**
 * "Best available" for a service: the highest-rated other professional for it (no
 * Preference Card needed). Ties go to the name, so the choice is stable.
 */
export function bestAvailable(
  category: SampleProfessional["category"],
  excludeId: string | null,
): SampleProfessional | null {
  return (
    SAMPLE_PROFESSIONALS.filter(
      (professional) => professional.category === category && professional.id !== excludeId,
    ).sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name))[0] ?? null
  );
}
