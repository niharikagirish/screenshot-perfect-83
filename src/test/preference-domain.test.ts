import { describe, expect, it } from "vitest";

import {
  decideCaptureRoute,
  isGroundedQuote,
  keepGroundedPreferences,
} from "@/lib/preference-domain";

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

  it("routes a two-star rating to safety and discards all preference candidates", () => {
    const decision = decideCaptureRoute({
      rating: 2,
      isComplaint: false,
      category: "Spa",
      message: "Medium pressure worked well.",
      preferences: [{ kind: "preference", quote: "Medium pressure" }],
    });

    expect(decision).toEqual({ route: "safety", preferences: [] });
  });

  it("does not send a three-star rating to safety on its own", () => {
    const decision = decideCaptureRoute({
      rating: 3,
      isComplaint: false,
      category: "Spa",
      message: "Medium pressure worked well.",
      preferences: [{ kind: "preference", quote: "Medium pressure" }],
    });

    expect(decision.route).not.toBe("safety");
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
describe("capture routing without a rating step (Entries B and C)", () => {
  it("creates a card from grounded quotes when there is no rating", () => {
    const decision = decideCaptureRoute({
      rating: null,
      isComplaint: false,
      category: "Spa",
      message: "Medium pressure worked well.",
      preferences: [{ kind: "preference", quote: "Medium pressure" }],
    });

    expect(decision).toEqual({
      route: "card",
      preferences: [{ kind: "preference", quote: "Medium pressure" }],
    });
  });

  it("still routes a complaint to safety when there is no rating", () => {
    const decision = decideCaptureRoute({
      rating: null,
      isComplaint: true,
      category: "Spa",
      message: "Medium pressure, but she was rude.",
      preferences: [{ kind: "preference", quote: "Medium pressure" }],
    });

    expect(decision).toEqual({ route: "safety", preferences: [] });
  });

  it("routes mixed praise and damage to safety, discarding the praise", () => {
    const decision = decideCaptureRoute({
      rating: 5,
      isComplaint: true,
      category: "Bathroom cleaning",
      message: "I liked the careful grout work, but the cleaner cracked a tile.",
      preferences: [{ kind: "preference", quote: "careful grout work" }],
    });

    expect(decision).toEqual({ route: "safety", preferences: [] });
  });

  it("grounds Hindi quotes exactly and rejects invented ones", () => {
    const decision = decideCaptureRoute({
      rating: 5,
      isComplaint: false,
      category: "Spa",
      message: "मध्यम दबाव रखें और पहले पैरों से शुरू करें।",
      preferences: [
        { kind: "preference", quote: "मध्यम दबाव" },
        { kind: "preference", quote: "हल्का दबाव" },
      ],
    });

    expect(decision).toEqual({
      route: "card",
      preferences: [{ kind: "preference", quote: "मध्यम दबाव" }],
    });
  });

  it("returns no preferences when every candidate quote is invented", () => {
    const decision = decideCaptureRoute({
      rating: 4,
      isComplaint: false,
      category: "Spa",
      message: "It was nice, thank you.",
      preferences: [{ kind: "preference", quote: "deep tissue" }],
    });

    expect(decision).toEqual({ route: "no_preferences", preferences: [] });
  });
});

describe("quote grounding: word boundaries and negation context", () => {
  it.each([
    ["Medium pressure worked well.", "Medium pressure"],
    ["Please use fragrance-free oil.", "fragrance-free oil"],
    ["Saturday mornings work best, about every four weeks.", "every four weeks"],
    ["मध्यम दबाव रखें।", "मध्यम दबाव"],
    ["Fade thoda low rakhna, beard ko clean shape dena.", "beard ko clean shape"],
  ])("accepts a positive preference: %s → %s", (message, quote) => {
    expect(isGroundedQuote(message, quote)).toBe(true);
  });

  it.each([
    ["I don't like deep tissue massage.", "don't like deep tissue massage"],
    ["I never want strong pressure.", "never want strong pressure"],
    ["Please use products with no strong smell.", "no strong smell"],
    ["मुझे तेज़ मसाज नहीं चाहिए।", "तेज़ मसाज नहीं चाहिए"],
    ["Strong pressure nahi chahiye.", "Strong pressure nahi chahiye"],
  ])("accepts a negative preference that keeps its negation: %s → %s", (message, quote) => {
    expect(isGroundedQuote(message, quote)).toBe(true);
  });

  it.each([
    ["I don't like deep tissue massage.", "like deep tissue massage"],
    ["I don't like deep tissue massage.", "like deep tissue massage."],
    ["I don't like deep tissue massage.", "deep tissue massage"],
    ["I never want strong pressure.", "want strong pressure"],
    ["I never want strong pressure.", "want strong pressure."],
    ["Please avoid strong pressure.", "strong pressure"],
    ["Strong pressure nahi chahiye.", "Strong pressure"],
  ])("rejects an English or Hinglish quote that drops its negation: %s → %s", (message, quote) => {
    expect(isGroundedQuote(message, quote)).toBe(false);
  });

  it.each([
    ["मुझे तेज़ मसाज नहीं चाहिए।", "तेज़ मसाज चाहिए।"],
    ["मुझे तेज़ मसाज नहीं चाहिए।", "तेज़ मसाज"],
    ["बिना तेल के मसाज करें।", "तेल के मसाज करें"],
  ])("rejects a Hindi quote that drops its negation: %s → %s", (message, quote) => {
    expect(isGroundedQuote(message, quote)).toBe(false);
  });

  it.each([
    ["Medium pressure worked well.", "edium pressure"],
    ["Medium pressure worked well.", "Medium pressure work"],
    ["Medium pressure worked well.", "pressure worke"],
    ["Please use fragrance-free oil.", "free oil"],
    ["Please use fragrance-free oil.", "fragrance"],
    ["I don't like it.", "I don"],
    ["मध्यम दबाव रखें।", "ध्यम दबाव"],
    ["मध्यम दबाव रखें।", "मध्यम दब"],
  ])("rejects a quote that starts or ends inside a word: %s → %s", (message, quote) => {
    expect(isGroundedQuote(message, quote)).toBe(false);
  });

  it.each([
    ["No oil please, but medium pressure was perfect.", "medium pressure"],
    ["I don't want oil. Medium pressure is perfect.", "Medium pressure"],
    ["Not too late in the day, Saturday mornings work best.", "Saturday mornings"],
    ["Medium pressure was perfect and nothing hurt.", "Medium pressure"],
    ["तेल नहीं चाहिए, लेकिन मध्यम दबाव रखें।", "मध्यम दबाव"],
    ["Oil nahi chahiye, medium pressure rakhna.", "medium pressure rakhna"],
    ["Not only medium pressure, also feet first.", "feet first"],
  ])("accepts a quote when unrelated negation is elsewhere: %s → %s", (message, quote) => {
    expect(isGroundedQuote(message, quote)).toBe(true);
  });

  it.each([
    ["Don't rush; feet first please.", "feet first", true],
    ["No strong pressure — medium pressure is fine.", "medium pressure is fine", true],
    ["No strong pressure but medium pressure is fine.", "medium pressure is fine", true],
    ["No strong pressure medium pressure is fine.", "medium pressure is fine", false],
    // "and" is not a clause boundary: the negation may carry over, so the quote is dropped.
    ["No oil and perfume please.", "perfume", false],
  ])("respects punctuation and clause boundaries: %s → %s (%s)", (message, quote, expected) => {
    expect(isGroundedQuote(message, quote)).toBe(expected);
  });

  it("accepts a quote when one occurrence is negated but another is not", () => {
    const message = "Last time it was not medium pressure; medium pressure today please.";
    expect(isGroundedQuote(message, "medium pressure")).toBe(true);
  });

  it("removes negation-stripped quotes in the capture decision", () => {
    const decision = decideCaptureRoute({
      rating: 5,
      isComplaint: false,
      category: "Spa",
      message: "I don't like deep tissue massage, but medium pressure is perfect.",
      preferences: [
        { kind: "preference", quote: "like deep tissue massage" },
        { kind: "preference", quote: "medium pressure" },
      ],
    });

    expect(decision).toEqual({
      route: "card",
      preferences: [{ kind: "preference", quote: "medium pressure" }],
    });
  });
});

describe("avoid quotes", () => {
  it("is grounded only when the customer negated it in the same clause", async () => {
    const { isGroundedAvoidQuote } = await import("@/lib/preference-domain");
    expect(isGroundedAvoidQuote("I don't like strong pressure.", "strong pressure")).toBe(true);
    expect(isGroundedAvoidQuote("Avoid scented products.", "scented products")).toBe(true);
    expect(isGroundedAvoidQuote("No hair products, please.", "hair products")).toBe(true);
    // Asked for, not avoided: never turned into an avoid instruction.
    expect(isGroundedAvoidQuote("I like strong pressure.", "strong pressure")).toBe(false);
    // Negation in another clause does not count.
    expect(isGroundedAvoidQuote("Not too late. Strong pressure is great.", "Strong pressure")).toBe(
      false,
    );
    expect(isGroundedAvoidQuote("Avoid scented products.", "oil")).toBe(false);
  });

  it("ends a negation at 'and' only when a new instruction follows", async () => {
    const { isGroundedAvoidQuote, isGroundedQuote } = await import("@/lib/preference-domain");
    const message =
      "Please use warm towels, avoid strong fragrances and ask before changing the pressure.";
    expect(isGroundedAvoidQuote(message, "strong fragrances")).toBe(true);
    expect(isGroundedQuote(message, "ask before changing the pressure")).toBe(true);
    // Without a new verb the negation covers the whole list.
    expect(isGroundedQuote("No oil and perfume, please.", "perfume")).toBe(false);
    expect(isGroundedAvoidQuote("No oil and perfume, please.", "perfume")).toBe(true);
  });
});
