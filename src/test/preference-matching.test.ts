import { afterEach, describe, expect, it } from "vitest";

import { SAMPLE_PROFESSIONALS, type PreferenceCard } from "@/data/sample";
import { matchProfessionals } from "@/lib/preference-matching";
import { loadPreferenceCards, savePreferenceCards } from "@/lib/preference-storage";

const spaCardWithoutProfessional: PreferenceCard = {
  id: "spa-card",
  category: "Spa",
  preferences: [
    { id: "p1", label: "Medium pressure", quote: "Medium pressure", source: "ai" },
    { id: "p2", label: "Fragrance-free oil", quote: "fragrance-free oil", source: "ai" },
    { id: "p3", label: "Feet first", quote: "feet first", source: "customer" },
  ],
  timing: null,
  frequency: null,
  preferredProfessional: null,
};

function summary(card: PreferenceCard) {
  return matchProfessionals(card, SAMPLE_PROFESSIONALS).map((match) => ({
    name: match.professional.name,
    matched: match.matchedPreferences.map((preference) => preference.label),
  }));
}

describe("matching professionals to saved preferences", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("matches a card without a preferred professional, best match first", () => {
    expect(summary(spaCardWithoutProfessional)).toEqual([
      { name: "Anita", matched: ["Medium pressure", "Fragrance-free oil", "Feet first"] },
      { name: "Meena", matched: ["Medium pressure", "Feet first"] },
      { name: "Kavya", matched: ["Fragrance-free oil"] },
    ]);
  });

  it("gives the same result whatever professional the card is linked to", () => {
    const linkedToPriya = {
      ...spaCardWithoutProfessional,
      preferredProfessional: { id: "priya", name: "Priya" },
    };
    const linkedToAnita = {
      ...spaCardWithoutProfessional,
      preferredProfessional: { id: "anita", name: "Anita" },
    };

    expect(summary(linkedToPriya)).toEqual(summary(spaCardWithoutProfessional));
    expect(summary(linkedToAnita)).toEqual(summary(spaCardWithoutProfessional));
  });

  it("only suggests available professionals in the same category", () => {
    const names = summary(spaCardWithoutProfessional).map((match) => match.name);

    expect(names).not.toContain("Priya"); // Spa, but unavailable
    for (const match of matchProfessionals(spaCardWithoutProfessional, SAMPLE_PROFESSIONALS)) {
      expect(match.professional.category).toBe("Spa");
      expect(match.professional.availabilityStatus).toBe("available");
    }
  });

  it("matches whole phrases only and suggests no one when nothing matches", () => {
    const card: PreferenceCard = {
      ...spaCardWithoutProfessional,
      preferences: [{ id: "p1", label: "Pressure", quote: "pressure", source: "customer" }],
    };
    expect(matchProfessionals(card, SAMPLE_PROFESSIONALS)).toEqual([]);
  });

  it("saves, reloads and matches a card without a professional", () => {
    expect(savePreferenceCards([spaCardWithoutProfessional])).toEqual({ ok: true });
    const loaded = loadPreferenceCards();
    expect(loaded.status).toBe("ready");

    const [reloaded] = loaded.cards;
    expect(reloaded?.preferredProfessional).toBeNull();
    if (!reloaded) return;
    expect(summary(reloaded).map((match) => match.name)).toEqual(["Anita", "Meena", "Kavya"]);
  });
});
