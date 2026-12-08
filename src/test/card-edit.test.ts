import { describe, expect, it } from "vitest";

import { INITIAL_PREFERENCE_CARDS, type PreferenceCard } from "@/data/sample";
import { applyCardEdit, editRowsFor, isAvoidLabel } from "@/lib/card-edit";

const card = INITIAL_PREFERENCE_CARDS[0] as PreferenceCard;
let counter = 0;
const newId = (prefix: string) => `${prefix}-test-${++counter}`;

describe("inline card editing", () => {
  it("keeps unchanged items exactly, with their original words", () => {
    const result = applyCardEdit(card, editRowsFor(card), newId);
    expect(result).toEqual({ ok: true, card });
  });

  it("changes, removes and adds only what the customer edited", () => {
    const rows = editRowsFor(card);
    const result = applyCardEdit(
      card,
      [
        { id: rows[0]?.id ?? null, label: "Light pressure" },
        rows[1] ?? { id: null, label: "" },
        // rows[2] and rows[3] removed
        { id: null, label: "  Avoid   strong pressure " },
      ],
      newId,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.card.id).toBe(card.id);
    expect(result.card.preferredProfessional).toEqual(card.preferredProfessional);
    expect(result.card.preferences).toEqual([
      { id: card.preferences[0]?.id, label: "Light pressure", quote: "", source: "customer" },
      card.preferences[1],
      {
        id: expect.stringMatching(/^pref-test-/),
        label: "Avoid strong pressure",
        quote: "",
        source: "customer",
        avoid: true,
      },
    ]);
  });

  it("ignores empty rows and keeps repeated preferences once", () => {
    const result = applyCardEdit(
      card,
      [
        { id: null, label: "Feet first" },
        { id: null, label: "feet  FIRST" },
        { id: null, label: "   " },
      ],
      newId,
    );
    expect(result.ok && result.card.preferences.map((item) => item.label)).toEqual(["Feet first"]);
  });

  it("refuses an empty card and over-long preferences", () => {
    expect(applyCardEdit(card, [], newId)).toEqual({ ok: false, reason: "empty" });
    expect(applyCardEdit(card, [{ id: null, label: "x".repeat(81) }], newId)).toEqual({
      ok: false,
      reason: "too_long",
    });
  });

  it("recognises avoid instructions", () => {
    expect(isAvoidLabel("Avoid scented products")).toBe(true);
    expect(isAvoidLabel("avoid  oil")).toBe(true);
    expect(isAvoidLabel("Avoiding nothing")).toBe(false);
    expect(isAvoidLabel("Avoid")).toBe(false);
  });
});
