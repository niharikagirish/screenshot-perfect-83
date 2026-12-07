import { afterEach, describe, expect, it } from "vitest";

import { loadPreferenceCards, savePreferenceCards } from "@/lib/preference-storage";

describe("sample Preference Card storage", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("restores an edited preference from local storage", () => {
    const cards = loadPreferenceCards();
    const firstCard = cards[0];
    expect(firstCard).toBeDefined();
    if (!firstCard) return;

    const firstPreference = firstCard.preferences[0];
    expect(firstPreference).toBeDefined();
    if (!firstPreference) return;

    const updatedCards = cards.map((card) =>
      card.id === firstCard.id
        ? {
            ...card,
            preferences: card.preferences.map((preference) =>
              preference.id === firstPreference.id
                ? { ...preference, label: "Gentle pressure" }
                : preference,
            ),
          }
        : card,
    );

    expect(savePreferenceCards(updatedCards)).toBe(true);
    expect(loadPreferenceCards()[0]?.preferences[0]?.label).toBe("Gentle pressure");
  });

  it("keeps an intentionally empty list empty after deleting all cards", () => {
    expect(savePreferenceCards([])).toBe(true);
    expect(loadPreferenceCards()).toEqual([]);
  });
});