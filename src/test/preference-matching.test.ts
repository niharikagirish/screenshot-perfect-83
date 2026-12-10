import { afterEach, describe, expect, it } from "vitest";

import { SAMPLE_PROFESSIONALS, type PreferenceCard } from "@/data/sample";
import { assessProfessionals, matchProfessionals } from "@/lib/preference-matching";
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
      // Priya is a Spa professional too; Your options shows her separately as preferred.
      { name: "Priya", matched: ["Medium pressure", "Fragrance-free oil", "Feet first"] },
      { name: "Anita", matched: ["Medium pressure", "Fragrance-free oil", "Feet first"] },
      { name: "Meena", matched: ["Medium pressure", "Feet first"] },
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

  it("only suggests professionals in the same category", () => {
    for (const match of matchProfessionals(spaCardWithoutProfessional, SAMPLE_PROFESSIONALS)) {
      expect(match.professional.category).toBe("Spa");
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
    expect(summary(reloaded).map((match) => match.name)).toEqual(["Priya", "Anita", "Meena"]);
  });

  it("never suggests a professional whose profile offers what the customer avoids", () => {
    const card: PreferenceCard = {
      ...spaCardWithoutProfessional,
      preferences: [
        { id: "a1", label: "Avoid deep tissue", quote: "deep tissue", source: "ai", avoid: true },
        { id: "a2", label: "Medium pressure", quote: "Medium pressure", source: "ai" },
      ],
    };
    // Anita is tagged "deep tissue": she is left out even though she offers medium pressure.
    expect(summary(card).map((match) => match.name)).not.toContain("Anita");
    expect(summary(card).map((match) => match.name)).toContain("Meena");
  });

  it("treats an older 'No …' label as something to avoid", () => {
    const card: PreferenceCard = {
      ...spaCardWithoutProfessional,
      preferences: [
        { id: "n1", label: "No deep tissue", quote: "", source: "customer" },
        { id: "n2", label: "Feet first", quote: "feet first", source: "ai" },
      ],
    };
    expect(summary(card).map((match) => match.name)).not.toContain("Anita");
  });

  it("counts a profile that also says 'no …' as honouring an avoid instruction", () => {
    const card: PreferenceCard = {
      id: "bath",
      category: "Bathroom cleaning",
      preferences: [
        { id: "b1", label: "Avoid strong smell", quote: "strong smell", source: "ai", avoid: true },
      ],
      timing: null,
      frequency: null,
      preferredProfessional: null,
    };
    const names = summary(card).map((match) => match.name);
    // Leela's profile says "no strong smell"; Ritu's says nothing about it.
    expect(names).toContain("Leela");
    expect(names).not.toContain("Ritu");
  });

  it("keeps the avoid flag through saving and loading", () => {
    const card: PreferenceCard = {
      ...spaCardWithoutProfessional,
      preferences: [
        {
          id: "s1",
          label: "Avoid scented products",
          quote: "scented products",
          source: "ai",
          avoid: true,
        },
      ],
    };
    expect(savePreferenceCards([card]).ok).toBe(true);
    const loaded = loadPreferenceCards();
    expect(loaded.status === "ready" && loaded.cards[0]?.preferences[0]?.avoid).toBe(true);
  });
});

describe("assessing every professional for the service (Someone like Priya)", () => {
  function assessment(card: PreferenceCard) {
    return assessProfessionals(card, SAMPLE_PROFESSIONALS)
      .filter((item) => item.professional.id !== "priya")
      .map((item) => ({
        name: item.professional.name,
        matched: item.matchedPreferences.map((preference) => preference.label),
        conflicts: item.conflicts.map((preference) => preference.label),
      }));
  }

  it("lists Anita and Meena for Priya's card with their genuine matches", () => {
    expect(assessment(spaCardWithoutProfessional)).toEqual([
      {
        name: "Anita",
        matched: ["Medium pressure", "Fragrance-free oil", "Feet first"],
        conflicts: [],
      },
      { name: "Meena", matched: ["Medium pressure", "Feet first"], conflicts: [] },
    ]);
  });

  it("keeps professionals with no word match, counting zero, and names any conflict", () => {
    const card: PreferenceCard = {
      ...spaCardWithoutProfessional,
      preferences: [
        { id: "l1", label: "Light pressure", quote: "light pressure", source: "ai" },
        {
          id: "l2",
          label: "Avoid aromatherapy oils",
          quote: "aromatherapy oils",
          source: "ai",
          avoid: true,
        },
      ],
    };
    expect(assessment(card)).toEqual([
      { name: "Anita", matched: [], conflicts: [] },
      { name: "Meena", matched: ["Light pressure"], conflicts: ["Avoid aromatherapy oils"] },
    ]);
    // The stricter matcher still never suggests either of them for this card.
    expect(matchProfessionals(card, SAMPLE_PROFESSIONALS)).toEqual([]);
  });
});
