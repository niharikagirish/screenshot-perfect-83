import { describe, expect, it } from "vitest";

import { INITIAL_PREFERENCE_CARDS, type PreferenceCard } from "@/data/sample";
import {
  MAX_ADDED_PREFERENCES,
  applySavePlan,
  createReviewDraft,
  existingCardFor,
  planSave,
  reviewReducer,
  reviewStatus,
  type ReviewAction,
  type ReviewDraft,
} from "@/lib/card-draft";
import type { ExtractedPreferenceItem } from "@/lib/extraction-contract";

function sequentialIds() {
  let next = 0;
  return (prefix: string) => {
    next += 1;
    return `${prefix}-${next}`;
  };
}

const spaMessage = "Use fragrance-free oil and keep the pressure gentle; feet first please.";
const spaPreferences: ExtractedPreferenceItem[] = [
  { kind: "preference", quote: "fragrance-free oil", label: "Fragrance-free oil" },
  { kind: "preference", quote: "pressure gentle", label: "Pressure gentle" },
  { kind: "preference", quote: "feet first", label: "Feet first" },
];

function spaDraft(overrides: Partial<ReviewDraft> = {}): ReviewDraft {
  return {
    ...createReviewDraft({
      origin: "ai",
      category: "Spa",
      message: spaMessage,
      preferences: spaPreferences,
      professional: { id: "priya", name: "Priya" },
      newId: sequentialIds(),
    }),
    ...overrides,
  };
}

function apply(draft: ReviewDraft, actions: ReviewAction[]): ReviewDraft {
  return actions.reduce(reviewReducer, draft);
}

function keepAll(draft: ReviewDraft): ReviewDraft {
  return apply(
    draft,
    draft.extracted.map((item) => ({ type: "decide", itemId: item.id, decision: "keep" })),
  );
}

const sampleSpaCard = INITIAL_PREFERENCE_CARDS[0] as PreferenceCard;

describe("createReviewDraft", () => {
  it("starts every grounded item undecided, with the professional link off", () => {
    const draft = spaDraft();
    expect(draft.extracted.map((item) => item.decision)).toEqual(["pending", "pending", "pending"]);
    expect(draft.extracted.every((item) => item.grounded)).toBe(true);
    expect(draft.linkProfessional).toBe(false);
    expect(draft.linkableProfessional).toEqual({ id: "priya", name: "Priya" });
  });

  it("marks an ungrounded quote as removed, and it can never be kept", () => {
    const draft = createReviewDraft({
      origin: "ai",
      category: "Spa",
      message: "I like a quiet room.",
      preferences: [{ kind: "preference", quote: "loud music", label: "Loud music" }],
      professional: null,
      newId: sequentialIds(),
    });
    const item = draft.extracted[0];
    expect(item?.grounded).toBe(false);
    expect(item?.decision).toBe("remove");
    const after = reviewReducer(draft, {
      type: "decide",
      itemId: item?.id ?? "",
      decision: "keep",
    });
    expect(after.extracted[0]?.decision).toBe("remove");
  });

  it("treats a negated quote as ungrounded", () => {
    const draft = createReviewDraft({
      origin: "ai",
      category: "Spa",
      message: "Please do not use strong oil.",
      preferences: [{ kind: "preference", quote: "strong oil", label: "Strong oil" }],
      professional: null,
      newId: sequentialIds(),
    });
    expect(draft.extracted[0]?.grounded).toBe(false);
  });
});

describe("reviewReducer and reviewStatus", () => {
  it("requires every item to be decided before continuing", () => {
    const draft = spaDraft();
    expect(reviewStatus(draft)).toMatchObject({ pending: 3, canContinue: false });
    const partly = apply(draft, [
      { type: "decide", itemId: draft.extracted[0]?.id ?? "", decision: "keep" },
    ]);
    expect(reviewStatus(partly).issues).toContain("items_pending");
    expect(reviewStatus(keepAll(draft))).toMatchObject({ pending: 0, kept: 3, canContinue: true });
  });

  it("needs at least one kept or added preference", () => {
    const draft = spaDraft();
    const allRemoved = apply(
      draft,
      draft.extracted.map((item) => ({ type: "decide", itemId: item.id, decision: "remove" })),
    );
    expect(reviewStatus(allRemoved).issues).toEqual(["nothing_to_save"]);
    const withOwn = reviewReducer(allRemoved, { type: "add", id: "own-1", label: "Warm towels" });
    expect(reviewStatus(withOwn).canContinue).toBe(true);
  });

  it("edits a label but never the quote", () => {
    const draft = keepAll(spaDraft());
    const id = draft.extracted[1]?.id ?? "";
    const renamed = reviewReducer(draft, { type: "rename", itemId: id, label: "Gentle pressure" });
    expect(renamed.extracted[1]).toMatchObject({
      label: "Gentle pressure",
      quote: "pressure gentle",
    });
  });

  it("blocks a kept item or added item with an empty label", () => {
    const draft = keepAll(spaDraft());
    const id = draft.extracted[0]?.id ?? "";
    expect(
      reviewStatus(reviewReducer(draft, { type: "rename", itemId: id, label: "  " })).issues,
    ).toEqual(["empty_label"]);
  });

  it("ignores blank additions and caps the number of added items", () => {
    let draft = reviewReducer(spaDraft(), { type: "add", id: "x", label: "   " });
    expect(draft.added).toHaveLength(0);
    for (let index = 0; index < MAX_ADDED_PREFERENCES + 2; index += 1) {
      draft = reviewReducer(draft, { type: "add", id: `a${index}`, label: `Item ${index}` });
    }
    expect(draft.added).toHaveLength(MAX_ADDED_PREFERENCES);
  });

  it("only sets the professional link when one was offered", () => {
    expect(reviewReducer(spaDraft(), { type: "set_link", link: true }).linkProfessional).toBe(true);
    const noProfessional = spaDraft({ linkableProfessional: null });
    expect(reviewReducer(noProfessional, { type: "set_link", link: true }).linkProfessional).toBe(
      false,
    );
  });
});

describe("planSave", () => {
  it("plans a new card when there is none for the service", () => {
    const plan = planSave({
      draft: keepAll(spaDraft()),
      cards: [],
      choice: null,
      newId: sequentialIds(),
    });
    expect(plan?.choice).toBe("new");
    expect(plan?.card.preferences.map((item) => item.quote)).toEqual([
      "fragrance-free oil",
      "pressure gentle",
      "feet first",
    ]);
    expect(plan?.card.preferences.every((item) => item.source === "ai")).toBe(true);
    expect(plan?.card.preferredProfessional).toBeNull();
  });

  it("does not choose for the customer when a card for the service exists", () => {
    expect(
      planSave({ draft: keepAll(spaDraft()), cards: [sampleSpaCard], choice: null }),
    ).toBeNull();
  });

  it("merges without removing anything and skips exact duplicates only", () => {
    const plan = planSave({
      draft: keepAll(spaDraft()),
      cards: [sampleSpaCard],
      choice: "merge",
      newId: sequentialIds(),
    });
    expect(plan?.choice).toBe("merge");
    // "Fragrance-free oil"/"fragrance-free oil" and "Feet first"/"feet first" are already saved.
    expect(plan?.alreadyOnCard.map((planned) => planned.item.label)).toEqual([
      "Fragrance-free oil",
      "Feet first",
    ]);
    expect(plan?.added.map((planned) => planned.item.label)).toEqual(["Pressure gentle"]);
    expect(plan?.staying).toHaveLength(sampleSpaCard.preferences.length);
    for (const item of sampleSpaCard.preferences) {
      expect(plan?.card.preferences).toContainEqual(item);
    }
    expect(plan?.card.id).toBe(sampleSpaCard.id);
  });

  it("keeps a differently worded preference instead of treating it as a duplicate", () => {
    const draft = keepAll(spaDraft());
    const renamed = reviewReducer(draft, {
      type: "rename",
      itemId: draft.extracted[0]?.id ?? "",
      label: "Only fragrance-free oil",
    });
    const plan = planSave({ draft: renamed, cards: [sampleSpaCard], choice: "merge" });
    expect(plan?.added.map((planned) => planned.item.label)).toContain("Only fragrance-free oil");
  });

  it("saves a separate card without touching the existing one", () => {
    const plan = planSave({
      draft: keepAll(spaDraft()),
      cards: [sampleSpaCard],
      choice: "separate",
      newId: sequentialIds(),
    });
    expect(plan?.choice).toBe("separate");
    expect(plan?.card.id).not.toBe(sampleSpaCard.id);
    expect(plan?.staying).toEqual([]);
    const next = plan === null ? null : applySavePlan([sampleSpaCard], plan);
    expect(next).toHaveLength(2);
    expect(next?.[0]).toEqual(sampleSpaCard);
  });

  it("fills empty timing and frequency slots once, keeping extra ones as separate preferences", () => {
    const draft = createReviewDraft({
      origin: "ai",
      category: "Spa",
      message: "Saturday mornings or Sunday mornings, every four weeks.",
      preferences: [
        { kind: "timing", quote: "Saturday mornings", label: "Saturday mornings" },
        { kind: "timing", quote: "Sunday mornings", label: "Sunday mornings" },
        { kind: "frequency", quote: "every four weeks", label: "Every four weeks" },
      ],
      professional: null,
      newId: sequentialIds(),
    });
    const plan = planSave({
      draft: keepAll(draft),
      cards: [],
      choice: null,
      newId: sequentialIds(),
    });
    expect(plan?.card.timing?.quote).toBe("Saturday mornings");
    expect(plan?.card.frequency?.quote).toBe("every four weeks");
    expect(plan?.card.preferences.map((item) => item.quote)).toEqual(["Sunday mornings"]);
    expect(plan?.added.find((planned) => planned.item.quote === "Sunday mornings")).toMatchObject({
      kind: "timing",
      placement: "preference",
      keptSeparatelyBecause: "another_item_filled_the_slot",
    });
  });

  it("never overwrites a filled timing slot when merging", () => {
    const existing: PreferenceCard = {
      ...sampleSpaCard,
      timing: { id: "t1", label: "Weekday evenings", quote: "weekday evenings", source: "ai" },
    };
    const draft = createReviewDraft({
      origin: "ai",
      category: "Spa",
      message: "Saturday mornings work best.",
      preferences: [{ kind: "timing", quote: "Saturday mornings", label: "Saturday mornings" }],
      professional: null,
      newId: sequentialIds(),
    });
    const plan = planSave({ draft: keepAll(draft), cards: [existing], choice: "merge" });
    expect(plan?.card.timing).toEqual(existing.timing);
    expect(plan?.added[0]).toMatchObject({ keptSeparatelyBecause: "slot_already_filled" });
  });

  it("saves customer-added items without a quote, marked as the customer's", () => {
    const draft = reviewReducer(
      apply(
        spaDraft(),
        spaDraft().extracted.map((item) => ({
          type: "decide",
          itemId: item.id,
          decision: "remove",
        })),
      ),
      { type: "add", id: "own", label: "Warm towels" },
    );
    const plan = planSave({ draft, cards: [], choice: null });
    expect(plan?.card.preferences).toEqual([
      expect.objectContaining({ label: "Warm towels", quote: "", source: "customer" }),
    ]);
    expect(plan?.removed).toHaveLength(3);
  });

  it("links a professional only when the customer chose to, and keeps an existing link", () => {
    const linked = reviewReducer(keepAll(spaDraft()), { type: "set_link", link: true });
    expect(
      planSave({ draft: linked, cards: [], choice: null })?.card.preferredProfessional,
    ).toEqual({
      id: "priya",
      name: "Priya",
    });
    const unlinked = planSave({
      draft: keepAll(spaDraft()),
      cards: [sampleSpaCard],
      choice: "merge",
    });
    expect(unlinked?.professional).toEqual({
      before: sampleSpaCard.preferredProfessional,
      after: sampleSpaCard.preferredProfessional,
    });
  });
});

describe("applySavePlan", () => {
  it("refuses a merge when the card changed since it was reviewed", () => {
    const plan = planSave({ draft: keepAll(spaDraft()), cards: [sampleSpaCard], choice: "merge" });
    if (plan === null) throw new Error("expected a plan");
    const changed = { ...sampleSpaCard, preferences: sampleSpaCard.preferences.slice(1) };
    expect(applySavePlan([changed], plan)).toBeNull();
    expect(applySavePlan([], plan)).toBeNull();
    expect(applySavePlan([sampleSpaCard], plan)).toEqual([plan.card]);
  });

  it("refuses a new card when a card for the service appeared meanwhile", () => {
    const plan = planSave({ draft: keepAll(spaDraft()), cards: [], choice: null });
    if (plan === null) throw new Error("expected a plan");
    expect(applySavePlan([sampleSpaCard], plan)).toBeNull();
    expect(applySavePlan([], plan)).toEqual([plan.card]);
  });

  it("finds the existing card for a service", () => {
    expect(existingCardFor([sampleSpaCard], "Spa")).toBe(sampleSpaCard);
    expect(existingCardFor([sampleSpaCard], "Kitchen cleaning")).toBeNull();
  });
});

describe("planSave with replace (the AI feedback flow)", () => {
  const rahulCard: PreferenceCard = {
    id: "card-rahul",
    category: "Men's grooming",
    preferences: [{ id: "r1", label: "Low fade", quote: "", source: "customer" }],
    timing: null,
    frequency: null,
    preferredProfessional: { id: "rahul", name: "Rahul" },
  };

  it("replaces only the linked professional's preferences, keeping id, service and link", () => {
    const draft = apply(keepAll(spaDraft()), [{ type: "set_link", link: true }]);
    const plan = planSave({ draft, cards: [sampleSpaCard, rahulCard], choice: "replace" });
    expect(plan?.choice).toBe("replace");
    expect(plan?.card.id).toBe(sampleSpaCard.id);
    expect(plan?.card.preferredProfessional).toEqual({ id: "priya", name: "Priya" });
    expect(plan?.card.preferences.map((item) => item.label)).toEqual([
      "Fragrance-free oil",
      "Pressure gentle",
      "Feet first",
    ]);
    if (plan === null) return;
    const after = applySavePlan([sampleSpaCard, rahulCard], plan);
    expect(after?.[1]).toBe(rahulCard);
    expect(after?.[0]?.preferences).toHaveLength(3);
  });

  it("refuses to apply when the card changed since the plan was made", () => {
    const draft = apply(keepAll(spaDraft()), [{ type: "set_link", link: true }]);
    const plan = planSave({ draft, cards: [sampleSpaCard], choice: "replace" });
    if (plan === null) throw new Error("no plan");
    const changed = { ...sampleSpaCard, preferences: [] };
    expect(applySavePlan([changed], plan)).toBeNull();
  });

  it("never replaces another professional's card for the same service", () => {
    const anitaSpa: PreferenceCard = {
      ...sampleSpaCard,
      id: "card-anita",
      preferredProfessional: { id: "anita", name: "Anita" },
    };
    const draft = apply(keepAll(spaDraft()), [{ type: "set_link", link: true }]);
    const plan = planSave({ draft, cards: [anitaSpa], choice: "replace" });
    expect(plan?.choice).toBe("new");
    if (plan === null) return;
    expect(applySavePlan([anitaSpa], plan)).toEqual([anitaSpa, plan.card]);
  });
});
