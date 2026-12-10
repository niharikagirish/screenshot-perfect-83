import { describe, expect, it } from "vitest";

import { quoteInContext } from "@/lib/quote-context";

describe("quoteInContext", () => {
  it("returns the sentence around the exact quote", () => {
    expect(
      quoteInContext("It was lovely. Medium pressure worked well, thanks! Bye.", "Medium pressure"),
    ).toEqual({ before: "", quote: "Medium pressure", after: " worked well, thanks!" });
  });

  it("keeps words after the quote that change its meaning visible", () => {
    expect(quoteInContext("Strong pressure is not for me.", "Strong pressure")).toEqual({
      before: "",
      quote: "Strong pressure",
      after: " is not for me.",
    });
  });

  it("works with the Devanagari danda", () => {
    expect(
      quoteInContext("मध्यम दबाव रखें। पहले पैरों से शुरू करें।", "पहले पैरों से शुरू करें"),
    ).toEqual({
      before: "",
      quote: "पहले पैरों से शुरू करें",
      after: "।",
    });
  });

  it("returns null when the quote is not in the message", () => {
    expect(quoteInContext("Feet first.", "head first")).toBeNull();
    expect(quoteInContext("Feet first.", "")).toBeNull();
  });
});
