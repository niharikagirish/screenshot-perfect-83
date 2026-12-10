import { afterEach, describe, expect, it, vi } from "vitest";

import { INITIAL_PREFERENCE_CARDS, type PreferenceCard } from "@/data/sample";
import {
  CORRUPTED_BACKUP_KEY_PREFIX,
  STORAGE_KEY,
  backUpAndResetStorage,
  loadPreferenceCards,
  resetDemoStorage,
  savePreferenceCards,
} from "@/lib/preference-storage";

const cardWithoutProfessional: PreferenceCard = {
  id: "card-no-professional",
  category: "Kitchen cleaning",
  preferences: [
    { id: "pref-1", label: "Food-safe products", quote: "food-safe products", source: "ai" },
  ],
  timing: null,
  frequency: null,
  preferredProfessional: null,
};

const legacyStoredValue = JSON.stringify([
  {
    id: "legacy-card",
    professionalId: "priya",
    professionalName: "Priya",
    category: "Spa",
    preferences: [
      { id: "legacy-1", label: "Medium pressure", quote: "medium pressure", source: "ai" },
    ],
    timing: null,
    frequency: null,
  },
]);

function readyCards(): PreferenceCard[] {
  const result = loadPreferenceCards();
  expect(result.status).toBe("ready");
  return result.cards;
}

describe("Preference Card storage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  describe("first visit", () => {
    it("initialises the sample cards only when nothing is stored", () => {
      const result = loadPreferenceCards();

      expect(result).toMatchObject({ status: "ready", origin: "initialised_sample" });
      expect(result.cards).toEqual(INITIAL_PREFERENCE_CARDS);
      expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null")).toEqual({
        version: 2,
        cards: INITIAL_PREFERENCE_CARDS,
      });
    });

    it("then reads the stored cards rather than re-initialising", () => {
      loadPreferenceCards();
      expect(loadPreferenceCards()).toMatchObject({ status: "ready", origin: "stored" });
    });
  });

  describe("saving and loading", () => {
    it("restores an edited preference from local storage", () => {
      const cards = readyCards();
      const firstCard = cards[0];
      const firstPreference = firstCard?.preferences[0];
      expect(firstCard).toBeDefined();
      expect(firstPreference).toBeDefined();
      if (!firstCard || !firstPreference) return;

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

      expect(savePreferenceCards(updatedCards)).toEqual({ ok: true });
      expect(readyCards()[0]?.preferences[0]?.label).toBe("Gentle pressure");
    });

    it("keeps an intentionally empty list empty after deleting all cards", () => {
      expect(savePreferenceCards([])).toEqual({ ok: true });
      expect(loadPreferenceCards()).toEqual({ status: "ready", cards: [], origin: "stored" });
    });

    it("saves and loads a card without a preferred professional", () => {
      expect(savePreferenceCards([cardWithoutProfessional])).toEqual({ ok: true });
      expect(readyCards()).toEqual([cardWithoutProfessional]);
    });

    it("never replaces the customer's own saved cards with sample cards", () => {
      savePreferenceCards([cardWithoutProfessional]);
      const cards = readyCards();
      expect(cards.map((card) => card.id)).toEqual(["card-no-professional"]);
    });

    it("rejects cards that do not match the card shape", () => {
      const invalid = {
        ...cardWithoutProfessional,
        category: "Car wash",
      } as unknown as PreferenceCard;
      expect(savePreferenceCards([invalid])).toEqual({ ok: false, reason: "invalid_cards" });
    });

    it("rejects an AI-derived preference without its source quote", () => {
      const withoutQuote: PreferenceCard = {
        ...cardWithoutProfessional,
        preferences: [{ id: "p", label: "Invented", quote: "  ", source: "ai" }],
      };
      expect(savePreferenceCards([withoutQuote])).toEqual({ ok: false, reason: "invalid_cards" });
    });

    it("accepts a customer-added preference without a quote", () => {
      const customerAdded: PreferenceCard = {
        ...cardWithoutProfessional,
        preferences: [{ id: "p", label: "Quiet service", quote: "", source: "customer" }],
      };
      expect(savePreferenceCards([customerAdded])).toEqual({ ok: true });
      expect(readyCards()).toEqual([customerAdded]);
    });

    it("reports stored AI preferences without quotes as corrupted, without overwriting them", () => {
      const raw = JSON.stringify({
        version: 2,
        cards: [
          {
            ...cardWithoutProfessional,
            preferences: [{ id: "p", label: "Invented", quote: "", source: "ai" }],
          },
        ],
      });
      window.localStorage.setItem(STORAGE_KEY, raw);

      expect(loadPreferenceCards()).toEqual({
        status: "corrupted",
        cards: [],
        reason: "invalid_shape",
      });
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe(raw);
    });

    it("reports a failed write instead of claiming success", () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
      expect(savePreferenceCards([cardWithoutProfessional])).toEqual({
        ok: false,
        reason: "write_failed",
      });
    });
  });

  describe("existing cards with professional details (version 1 format)", () => {
    it("still load, with the professional kept as an optional association", () => {
      window.localStorage.setItem(STORAGE_KEY, legacyStoredValue);

      expect(loadPreferenceCards()).toEqual({
        status: "ready",
        origin: "migrated",
        cards: [
          {
            id: "legacy-card",
            category: "Spa",
            preferences: [
              { id: "legacy-1", label: "Medium pressure", quote: "medium pressure", source: "ai" },
            ],
            timing: null,
            frequency: null,
            preferredProfessional: { id: "priya", name: "Priya" },
          },
        ],
      });
    });

    it("are not rewritten just by loading them", () => {
      window.localStorage.setItem(STORAGE_KEY, legacyStoredValue);
      loadPreferenceCards();
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe(legacyStoredValue);
    });

    it("are written in the current format on the next save", () => {
      window.localStorage.setItem(STORAGE_KEY, legacyStoredValue);
      expect(savePreferenceCards(readyCards())).toEqual({ ok: true });
      expect(loadPreferenceCards()).toMatchObject({ status: "ready", origin: "stored" });
    });
  });

  describe("corrupted or unreadable storage", () => {
    it.each([
      ["invalid JSON", "{not json", "invalid_json"],
      [
        "an invalid card among valid ones",
        JSON.stringify({ version: 2, cards: [{ id: 1 }] }),
        "invalid_shape",
      ],
      ["an unexpected value", JSON.stringify("hello"), "invalid_shape"],
      [
        "an unknown format version",
        JSON.stringify({ version: 99, cards: [] }),
        "unsupported_version",
      ],
    ])("reports %s and leaves the stored value untouched", (_label, raw, reason) => {
      window.localStorage.setItem(STORAGE_KEY, raw);

      expect(loadPreferenceCards()).toEqual({ status: "corrupted", cards: [], reason });
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe(raw);
    });

    it("refuses to overwrite corrupted data when saving", () => {
      window.localStorage.setItem(STORAGE_KEY, "{not json");

      expect(savePreferenceCards([cardWithoutProfessional])).toEqual({
        ok: false,
        reason: "corrupted_storage",
      });
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe("{not json");
    });

    it("backs up the corrupted value before an explicit reset to an empty list", () => {
      window.localStorage.setItem(STORAGE_KEY, "{not json");
      const now = new Date("2026-12-07T10:00:00.000Z");

      const result = backUpAndResetStorage(now);

      const backupKey = `${CORRUPTED_BACKUP_KEY_PREFIX}2026-12-07T10:00:00.000Z`;
      expect(result).toEqual({ ok: true, backupKey });
      expect(window.localStorage.getItem(backupKey)).toBe("{not json");
      expect(loadPreferenceCards()).toEqual({ status: "ready", cards: [], origin: "stored" });
    });

    it("changes nothing if the backup cannot be written", () => {
      window.localStorage.setItem(STORAGE_KEY, "{not json");
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });

      expect(backUpAndResetStorage()).toEqual({ ok: false, reason: "backup_failed" });
      vi.restoreAllMocks();
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe("{not json");
    });

    it("never overwrites an earlier backup, even for resets at the same moment", () => {
      const now = new Date("2026-12-07T10:00:00.000Z");
      const baseKey = `${CORRUPTED_BACKUP_KEY_PREFIX}2026-12-07T10:00:00.000Z`;

      window.localStorage.setItem(STORAGE_KEY, "{first corrupted value");
      const first = backUpAndResetStorage(now);
      const second = backUpAndResetStorage(now);

      expect(first).toEqual({ ok: true, backupKey: baseKey });
      expect(second).toEqual({ ok: true, backupKey: `${baseKey}#2` });
      expect(window.localStorage.getItem(baseKey)).toBe("{first corrupted value");
    });

    it("reports unavailable storage instead of falling back to sample cards", () => {
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
        throw new Error("SecurityError");
      });
      expect(loadPreferenceCards()).toEqual({
        status: "unavailable",
        cards: [],
        reason: "storage_error",
      });
    });
  });
});

describe("Reset demo storage", () => {
  afterEach(() => window.localStorage.clear());

  it("removes every prototype key and writes the initial sample cards, the same each time", () => {
    savePreferenceCards([cardWithoutProfessional]);
    window.localStorage.setItem(`${CORRUPTED_BACKUP_KEY_PREFIX}x`, "old");
    window.localStorage.setItem("unrelated-key", "kept");

    expect(resetDemoStorage()).toEqual({ ok: true, cards: INITIAL_PREFERENCE_CARDS });
    const first = window.localStorage.getItem(STORAGE_KEY);
    expect(resetDemoStorage().ok).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(first);

    const load = loadPreferenceCards();
    expect(load.status).toBe("ready");
    expect(load.cards).toEqual(INITIAL_PREFERENCE_CARDS);
    expect(Object.keys(window.localStorage).sort()).toEqual([STORAGE_KEY, "unrelated-key"]);
  });

  it("reports a failed write instead of claiming a reset", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    try {
      expect(resetDemoStorage()).toEqual({ ok: false, reason: "write_failed" });
    } finally {
      setItem.mockRestore();
    }
  });
});

describe("Earlier demo data", () => {
  afterEach(() => window.localStorage.clear());

  it("starts again from the current demo data and removes the old key, so Priya has no card", () => {
    // What a browser kept from the earlier demo, where Priya started with a Spa card.
    window.localStorage.setItem(
      "preference-card:sample-v1",
      JSON.stringify({
        version: 2,
        cards: [
          {
            id: "sample-priya-card",
            category: "Spa",
            preferences: [
              { id: "p1", label: "Medium pressure", quote: "medium pressure", source: "ai" },
            ],
            timing: null,
            frequency: null,
            preferredProfessional: { id: "priya", name: "Priya" },
          },
        ],
      }),
    );
    const result = loadPreferenceCards();
    expect(result.status).toBe("ready");
    expect(result.cards).toEqual(INITIAL_PREFERENCE_CARDS);
    expect(result.cards.some((card) => card.preferredProfessional?.id === "priya")).toBe(false);
    expect(window.localStorage.getItem("preference-card:sample-v1")).toBeNull();
    expect(Object.keys(window.localStorage)).toEqual([STORAGE_KEY]);
  });
});
