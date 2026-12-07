import { describe, expect, it, vi } from "vitest";

import { DEMO_SAMPLES, findDemoSample } from "@/data/demo-responses";
import { EVALUATION_CASES } from "@/data/sample";
import {
  MAX_MESSAGE_LENGTH,
  type AiFailureReason,
  type ExtractionRequest,
  type ModelCallOutcome,
  type ModelExtraction,
} from "@/lib/extraction-contract";
import { runExtraction, type ExtractionDeps } from "@/lib/extract-preferences";

const SPA_MESSAGE = "Medium pressure worked well, and I liked that you started with my feet.";

function aiReturning(output: unknown) {
  const callModel = vi.fn(async (_request: ExtractionRequest): Promise<ModelCallOutcome> => ({
    ok: true,
    output,
  }));
  const deps: ExtractionDeps = { mode: "ai", callModel };
  return { deps, callModel };
}

function aiFailing(outcome: ModelCallOutcome) {
  const callModel = vi.fn(async (_request: ExtractionRequest) => outcome);
  const deps: ExtractionDeps = { mode: "ai", callModel };
  return { deps, callModel };
}

const spaExtraction: ModelExtraction = {
  category: "Spa",
  isComplaint: false,
  complaintQuote: "",
  preferences: [
    { kind: "preference", quote: "Medium pressure" },
    { kind: "preference", quote: "started with my feet" },
  ],
};

describe("runExtraction: input checks", () => {
  it.each([
    ["an empty message", { message: "", rating: 5, categoryHint: "Spa" }],
    ["a whitespace-only message", { message: "   ", rating: 5, categoryHint: "Spa" }],
    [
      "a message over the limit",
      { message: "a".repeat(MAX_MESSAGE_LENGTH + 1), rating: 5, categoryHint: "Spa" },
    ],
    ["a rating above 5", { message: SPA_MESSAGE, rating: 6, categoryHint: "Spa" }],
    ["a fractional rating", { message: SPA_MESSAGE, rating: 4.5, categoryHint: "Spa" }],
    ["an unsupported category", { message: SPA_MESSAGE, rating: 5, categoryHint: "Car wash" }],
    ["an unexpected field", { message: SPA_MESSAGE, rating: 5, categoryHint: "Spa", extra: 1 }],
    ["a non-object", "hello"],
  ])("rejects %s without calling the model", async (_label, input) => {
    const { deps, callModel } = aiReturning(spaExtraction);

    expect(await runExtraction(input, deps)).toEqual({ status: "invalid_input", mode: "ai" });
    expect(callModel).not.toHaveBeenCalled();
  });

  it("accepts a message of exactly the limit and sends the trimmed text to the model", async () => {
    const { deps, callModel } = aiReturning({ ...spaExtraction, preferences: [] });

    await runExtraction({ message: `  ${SPA_MESSAGE}  `, rating: 5, categoryHint: "Spa" }, deps);
    await runExtraction(
      { message: "a".repeat(MAX_MESSAGE_LENGTH), rating: 5, categoryHint: "Spa" },
      deps,
    );

    expect(callModel).toHaveBeenNthCalledWith(1, {
      message: SPA_MESSAGE,
      rating: 5,
      categoryHint: "Spa",
    });
    expect(callModel).toHaveBeenCalledTimes(2);
  });
});

describe("runExtraction: safety comes before the model", () => {
  it.each([1, 2, 3])(
    "routes a %i-star rating to safety without calling the model",
    async (rating) => {
      const { deps, callModel } = aiReturning(spaExtraction);

      expect(
        await runExtraction({ message: SPA_MESSAGE, rating, categoryHint: "Spa" }, deps),
      ).toEqual({
        status: "ok",
        mode: "ai",
        decidedBy: "rating",
        route: "safety",
        category: "Spa",
        preferences: [],
      });
      expect(callModel).not.toHaveBeenCalled();
    },
  );

  it.each([5, null])(
    "routes a clear complaint to safety without calling the model (rating %s)",
    async (rating) => {
      const { deps, callModel } = aiReturning(spaExtraction);

      const result = await runExtraction(
        {
          message: "Medium pressure was fine but she was rude.",
          rating,
          categoryHint: "Spa",
        },
        deps,
      );

      expect(result).toMatchObject({
        status: "ok",
        decidedBy: "complaint_signal",
        route: "safety",
        preferences: [],
      });
      expect(callModel).not.toHaveBeenCalled();
    },
  );

  it("still routes to safety when only the AI detects the complaint, discarding preferences", async () => {
    const { deps } = aiReturning({
      ...spaExtraction,
      isComplaint: true,
      complaintQuote: "the whole visit was terrible",
    });

    const result = await runExtraction(
      {
        message: "Medium pressure worked well, but the whole visit was terrible.",
        rating: 5,
        categoryHint: "Spa",
      },
      deps,
    );

    expect(result).toMatchObject({
      status: "ok",
      decidedBy: "ai_model",
      route: "safety",
      preferences: [],
    });
  });
});

describe("runExtraction: AI results", () => {
  it("creates a card from grounded quotes, with labels taken from the customer's words", async () => {
    const { deps } = aiReturning(spaExtraction);

    expect(
      await runExtraction({ message: SPA_MESSAGE, rating: 5, categoryHint: "Spa" }, deps),
    ).toEqual({
      status: "ok",
      mode: "ai",
      decidedBy: "ai_model",
      route: "card",
      category: "Spa",
      preferences: [
        { kind: "preference", quote: "Medium pressure", label: "Medium pressure" },
        { kind: "preference", quote: "started with my feet", label: "Started with my feet" },
      ],
    });
  });

  it("rejects invented and untrimmed quotes", async () => {
    const { deps } = aiReturning({
      ...spaExtraction,
      preferences: [
        { kind: "preference", quote: "Medium pressure" },
        { kind: "preference", quote: "fragrance-free oil" },
        { kind: "preference", quote: " started with my feet" },
      ],
    });

    const result = await runExtraction(
      { message: SPA_MESSAGE, rating: 5, categoryHint: "Spa" },
      deps,
    );

    expect(result).toMatchObject({
      route: "card",
      preferences: [{ quote: "Medium pressure" }],
    });
  });

  it("returns no preferences when every quote is invented", async () => {
    const { deps } = aiReturning({
      ...spaExtraction,
      preferences: [{ kind: "preference", quote: "deep tissue massage" }],
    });

    const result = await runExtraction(
      { message: "It was nice, thank you.", rating: null, categoryHint: "Spa" },
      deps,
    );

    expect(result).toMatchObject({ status: "ok", route: "no_preferences", preferences: [] });
  });

  it("routes unrelated requests out of scope", async () => {
    const { deps } = aiReturning({ ...spaExtraction, category: "out_of_scope", preferences: [] });

    const result = await runExtraction(
      {
        message: "Can you also recommend a car wash with an interior vacuum?",
        rating: 5,
        categoryHint: "Spa",
      },
      deps,
    );

    expect(result).toMatchObject({ status: "ok", route: "out_of_scope", preferences: [] });
  });

  it.each([
    ["a missing field", { category: "Spa", isComplaint: false, preferences: [] }],
    [
      "an unknown kind",
      { ...spaExtraction, preferences: [{ kind: "colour", quote: "Medium pressure" }] },
    ],
    ["an unknown category", { ...spaExtraction, category: "Car wash" }],
    ["an empty quote", { ...spaExtraction, preferences: [{ kind: "preference", quote: "" }] }],
    [
      "too many preferences",
      {
        ...spaExtraction,
        preferences: Array.from({ length: 13 }, () => ({
          kind: "preference",
          quote: "Medium pressure",
        })),
      },
    ],
    ["a non-object", "Medium pressure"],
    ["null", null],
  ])("returns invalid_response for %s, never a partial card", async (_label, output) => {
    const { deps } = aiReturning(output);

    expect(
      await runExtraction({ message: SPA_MESSAGE, rating: 5, categoryHint: "Spa" }, deps),
    ).toEqual({
      status: "invalid_response",
      mode: "ai",
    });
  });
});

describe("runExtraction: AI errors never become demo responses", () => {
  const failures: [AiFailureReason, boolean][] = [
    ["not_configured", false],
    ["network", true],
    ["timeout", true],
    ["rate_limited", true],
    ["payment_required", false],
    ["rejected", false],
    ["upstream_error", true],
    ["unknown", true],
  ];

  it.each(failures)(
    "returns ai_unavailable (%s) even for an exact demo sample phrase",
    async (failure, retryable) => {
      const { deps } = aiFailing({ ok: false, failure, retryable });

      // SPA_MESSAGE is a predefined demo sample: it must still not produce a demo result.
      expect(findDemoSample(SPA_MESSAGE, "Spa")).not.toBeNull();
      expect(
        await runExtraction({ message: SPA_MESSAGE, rating: 5, categoryHint: "Spa" }, deps),
      ).toEqual({
        status: "ai_unavailable",
        mode: "ai",
        reason: failure,
        retryable,
      });
    },
  );

  it("treats an unexpected throw as ai_unavailable", async () => {
    const deps: ExtractionDeps = {
      mode: "ai",
      callModel: () => Promise.reject(new Error("boom")),
    };

    expect(
      await runExtraction({ message: SPA_MESSAGE, rating: 5, categoryHint: "Spa" }, deps),
    ).toEqual({
      status: "ai_unavailable",
      mode: "ai",
      reason: "unknown",
      retryable: true,
    });
  });

  it("returns invalid_response when the model's reply is not JSON", async () => {
    const { deps } = aiFailing({ ok: false, failure: "invalid_json" });

    expect(
      await runExtraction({ message: SPA_MESSAGE, rating: 5, categoryHint: "Spa" }, deps),
    ).toEqual({
      status: "invalid_response",
      mode: "ai",
    });
  });
});

describe("runExtraction: demo mode", () => {
  const demo: ExtractionDeps = { mode: "demo" };

  it("has a predefined sample for every evaluation case", () => {
    expect(DEMO_SAMPLES.map((sample) => sample.id)).toEqual(
      EVALUATION_CASES.map((testCase) => testCase.id),
    );
  });

  it.each(EVALUATION_CASES.map((testCase) => [testCase.id, testCase] as const))(
    "reaches the expected route and quotes for %s",
    async (_id, testCase) => {
      const result = await runExtraction(
        { message: testCase.message, rating: 5, categoryHint: testCase.categoryHint },
        demo,
      );

      expect(result.status).toBe("ok");
      if (result.status !== "ok") return;
      expect(result.mode).toBe("demo");
      expect(result.route).toBe(testCase.expectedRoute);
      const expectedQuotes = testCase.expectedRoute === "card" ? testCase.expectedQuotes : [];
      expect(result.preferences.map((preference) => preference.quote)).toEqual(expectedQuotes);
      expect(result.decidedBy).not.toBe("ai_model");
    },
  );

  it("labels sample answers as demo samples, not AI output", async () => {
    const result = await runExtraction(
      { message: SPA_MESSAGE, rating: 5, categoryHint: "Spa" },
      demo,
    );
    expect(result).toMatchObject({
      status: "ok",
      mode: "demo",
      decidedBy: "demo_sample",
      route: "card",
    });
  });

  it("gives timing and frequency quotes their own kinds", async () => {
    const result = await runExtraction(
      {
        message: "Saturday mornings work best, about every four weeks.",
        rating: null,
        categoryHint: "Spa",
      },
      demo,
    );
    expect(result).toMatchObject({
      route: "card",
      preferences: [
        { kind: "timing", quote: "Saturday mornings" },
        { kind: "frequency", quote: "every four weeks" },
      ],
    });
  });

  it.each([
    ["unknown text", "Please use lavender oil.", "Spa"],
    [
      "a near-miss of a sample phrase",
      "medium pressure worked well, and I liked that you started with my feet.",
      "Spa",
    ],
    ["a sample phrase with the wrong category", SPA_MESSAGE, "Men's grooming"],
  ] as const)(
    "returns demo_unsupported for %s, without guessing",
    async (_label, message, categoryHint) => {
      expect(await runExtraction({ message, rating: 5, categoryHint }, demo)).toEqual({
        status: "demo_unsupported",
        mode: "demo",
      });
    },
  );

  it("applies the rating rule before looking up a sample", async () => {
    expect(
      await runExtraction({ message: SPA_MESSAGE, rating: 2, categoryHint: "Spa" }, demo),
    ).toMatchObject({
      status: "ok",
      mode: "demo",
      decidedBy: "rating",
      route: "safety",
    });
  });
});

describe("runExtraction: contradictory complaint output and category checks", () => {
  const message = "Medium pressure worked well but she was unpleasant.";

  it("routes to safety when isComplaint is false but a complaint quote is given", async () => {
    const { deps } = aiReturning({
      category: "Spa",
      isComplaint: false,
      complaintQuote: "she was unpleasant",
      preferences: [{ kind: "preference", quote: "Medium pressure" }],
    });

    expect(await runExtraction({ message, rating: 5, categoryHint: "Spa" }, deps)).toEqual({
      status: "ok",
      mode: "ai",
      decidedBy: "ai_model",
      route: "safety",
      category: "Spa",
      preferences: [],
    });
  });

  it("routes to safety when isComplaint is true with a complaint quote", async () => {
    const { deps } = aiReturning({
      category: "Spa",
      isComplaint: true,
      complaintQuote: "she was unpleasant",
      preferences: [{ kind: "preference", quote: "Medium pressure" }],
    });

    expect(await runExtraction({ message, rating: null, categoryHint: "Spa" }, deps)).toMatchObject(
      {
        status: "ok",
        route: "safety",
        preferences: [],
      },
    );
  });

  it("does not treat a whitespace-only complaint quote as a complaint", async () => {
    const { deps } = aiReturning({ ...spaExtraction, complaintQuote: "   " });

    expect(
      await runExtraction({ message: SPA_MESSAGE, rating: 5, categoryHint: "Spa" }, deps),
    ).toMatchObject({ status: "ok", route: "card" });
  });

  it("returns invalid_response when the model's category conflicts with the customer's", async () => {
    const { deps } = aiReturning({ ...spaExtraction, category: "Kitchen cleaning" });

    expect(
      await runExtraction({ message: SPA_MESSAGE, rating: 5, categoryHint: "Spa" }, deps),
    ).toEqual({ status: "invalid_response", mode: "ai" });
  });

  it("still routes a complaint to safety when the category also conflicts", async () => {
    const { deps } = aiReturning({
      ...spaExtraction,
      category: "Kitchen cleaning",
      isComplaint: true,
      complaintQuote: "she was unpleasant",
    });

    expect(await runExtraction({ message, rating: 5, categoryHint: "Spa" }, deps)).toMatchObject({
      status: "ok",
      route: "safety",
      preferences: [],
    });
  });

  it("creates a card when the category matches the customer's", async () => {
    const { deps } = aiReturning(spaExtraction);

    expect(
      await runExtraction({ message: SPA_MESSAGE, rating: 5, categoryHint: "Spa" }, deps),
    ).toMatchObject({ status: "ok", route: "card", category: "Spa" });
  });

  it("keeps out-of-scope handling when the category is out_of_scope", async () => {
    const { deps } = aiReturning({ ...spaExtraction, category: "out_of_scope", preferences: [] });

    expect(
      await runExtraction(
        { message: "Can you recommend a car wash?", rating: 5, categoryHint: "Spa" },
        deps,
      ),
    ).toMatchObject({ status: "ok", route: "out_of_scope", preferences: [] });
  });
});
