import { describe, expect, it } from "vitest";

import { decideCaptureRoute, keepGroundedPreferences } from "@/lib/preference-domain";

describe("preference extraction safety rules", () => {
  it("keeps only preferences whose quotes appear exactly in the customer's words", () => {
    const kept = keepGroundedPreferences("Medium pressure felt comfortable.", [
      { kind: "preference", quote: "Medium pressure" },
      { kind: "preference", quote: "gentle pressure" },
      { kind: "preference", quote: " felt comfortable." },
    ]);

    // " felt comfortable." appears in the source text but is not trimmed, so the
    // grounding rule intentionally rejects it alongside the invented "gentle pressure".
    expect(kept).toEqual([{ kind: "preference", quote: "Medium pressure" }]);
  });

  it("routes a three-star rating to safety and discards all preference candidates", () => {
    const decision = decideCaptureRoute({
      rating: 3,
      isComplaint: false,
      category: "Spa",
      message: "Medium pressure worked well.",
      preferences: [{ kind: "preference", quote: "Medium pressure" }],
    });

    expect(decision).toEqual({ route: "safety", preferences: [] });
  });

  it("routes any reported complaint to safety instead of creating a preference card", () => {
    const decision = decideCaptureRoute({
      rating: 5,
      isComplaint: true,
      category: "Bathroom cleaning",
      message: "The cleaner cracked a tile.",
      preferences: [{ kind: "preference", quote: "cracked a tile" }],
    });

    expect(decision).toEqual({ route: "safety", preferences: [] });
  });

  it("routes unrelated service requests away from preference-card creation", () => {
    const decision = decideCaptureRoute({
      rating: 5,
      isComplaint: false,
      category: "out_of_scope",
      message: "Can you recommend a car wash?",
      preferences: [],
    });

    expect(decision).toEqual({ route: "out_of_scope", preferences: [] });
  });
});