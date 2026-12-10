import type {
  PreferenceCard,
  PreferenceItem,
  PreferredProfessional,
  ServiceCategory,
} from "@/data/sample";
import type { ExtractedPreferenceItem, ExtractionMode } from "@/lib/extraction-contract";
import {
  isGroundedAvoidQuote,
  isGroundedQuote,
  type PreferenceKind,
} from "@/lib/preference-domain";

/**
 * The customer's review of extracted preferences before anything is saved, and the plan
 * for saving it. Pure functions only: the UI decides when to call them.
 *
 * Rules:
 * - Every extracted item must be explicitly kept or removed; nothing is kept by default.
 * - An extracted item's quote is never edited, and an item whose quote is not grounded
 *   in the customer's words can never be kept.
 * - The label can be edited. Customer-added items have no quote and say so.
 * - The optional professional link is off by default and only set by the customer.
 * - Saving never overwrites or drops anything already on a card.
 */

export const MAX_LABEL_LENGTH = 120;
export const MAX_ADDED_PREFERENCES = 12;

/** Where the draft came from: a real AI result, a fixed demo response, or the customer alone. */
export type DraftOrigin = ExtractionMode | "manual";

export type ReviewDecision = "pending" | "keep" | "remove";

export interface ExtractedDraftItem {
  id: string;
  kind: PreferenceKind;
  /** The customer's exact words. Never changed. */
  quote: string;
  label: string;
  /** False when the quote cannot be found, as written, in the customer's message. */
  grounded: boolean;
  decision: ReviewDecision;
}

export interface AddedDraftItem {
  id: string;
  label: string;
}

export interface ReviewDraft {
  id: string;
  origin: DraftOrigin;
  category: ServiceCategory;
  /** The customer's original words; empty for a manual draft. */
  message: string;
  extracted: ExtractedDraftItem[];
  added: AddedDraftItem[];
  /** The professional from the entry point, if any. Offered, never assumed. */
  linkableProfessional: PreferredProfessional | null;
  linkProfessional: boolean;
}

export type IdFactory = (prefix: string) => string;

export const createId: IdFactory = (prefix) => {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
};

export function createReviewDraft({
  origin,
  category,
  message,
  preferences,
  professional,
  newId = createId,
}: {
  origin: DraftOrigin;
  category: ServiceCategory;
  message: string;
  preferences: readonly ExtractedPreferenceItem[];
  professional: PreferredProfessional | null;
  newId?: IdFactory;
}): ReviewDraft {
  return {
    id: newId("draft"),
    origin,
    category,
    message,
    extracted: preferences.map((preference) => {
      const grounded =
        preference.kind === "avoid"
          ? isGroundedAvoidQuote(message, preference.quote)
          : isGroundedQuote(message, preference.quote);
      return {
        id: newId("item"),
        kind: preference.kind,
        quote: preference.quote,
        label: preference.label,
        grounded,
        // An ungrounded item starts (and stays) removed; a grounded one waits for the customer.
        decision: grounded ? "pending" : "remove",
      };
    }),
    added: [],
    linkableProfessional: professional,
    linkProfessional: false,
  };
}

/**
 * The simple consumer journey has no item-by-item review: the customer sees the whole card
 * and confirms it with one Save. This keeps every grounded item (ungrounded ones stay
 * removed) and links the booking's professional, if there is one. Nothing is saved until
 * that Save.
 */
export function acceptDraft(draft: ReviewDraft): ReviewDraft {
  return {
    ...draft,
    extracted: draft.extracted.map((item) =>
      item.grounded && item.decision === "pending" ? { ...item, decision: "keep" } : item,
    ),
    linkProfessional: draft.linkableProfessional !== null,
  };
}

export type ReviewAction =
  | { type: "decide"; itemId: string; decision: "keep" | "remove" }
  | { type: "rename"; itemId: string; label: string }
  | { type: "add"; id: string; label: string }
  | { type: "rename_added"; id: string; label: string }
  | { type: "remove_added"; id: string }
  | { type: "set_link"; link: boolean };

function clampLabel(label: string): string {
  return label.slice(0, MAX_LABEL_LENGTH);
}

export function reviewReducer(draft: ReviewDraft, action: ReviewAction): ReviewDraft {
  switch (action.type) {
    case "decide":
      return {
        ...draft,
        extracted: draft.extracted.map((item) =>
          item.id === action.itemId && (item.grounded || action.decision === "remove")
            ? { ...item, decision: action.decision }
            : item,
        ),
      };
    case "rename":
      return {
        ...draft,
        extracted: draft.extracted.map((item) =>
          item.id === action.itemId ? { ...item, label: clampLabel(action.label) } : item,
        ),
      };
    case "add": {
      const label = clampLabel(action.label.trim());
      if (label.length === 0 || draft.added.length >= MAX_ADDED_PREFERENCES) return draft;
      return { ...draft, added: [...draft.added, { id: action.id, label }] };
    }
    case "rename_added":
      return {
        ...draft,
        added: draft.added.map((item) =>
          item.id === action.id ? { ...item, label: clampLabel(action.label) } : item,
        ),
      };
    case "remove_added":
      return { ...draft, added: draft.added.filter((item) => item.id !== action.id) };
    case "set_link":
      if (draft.linkableProfessional === null) return draft;
      return { ...draft, linkProfessional: action.link };
  }
}

export type ReviewIssue = "items_pending" | "nothing_to_save" | "empty_label";

export interface ReviewStatus {
  pending: number;
  kept: number;
  added: number;
  issues: ReviewIssue[];
  canContinue: boolean;
}

export function reviewStatus(draft: ReviewDraft): ReviewStatus {
  const pending = draft.extracted.filter((item) => item.decision === "pending").length;
  const keptItems = draft.extracted.filter((item) => item.decision === "keep");
  const issues: ReviewIssue[] = [];
  if (pending > 0) issues.push("items_pending");
  if (keptItems.length + draft.added.length === 0) issues.push("nothing_to_save");
  if (
    keptItems.some((item) => item.label.trim().length === 0) ||
    draft.added.some((item) => item.label.trim().length === 0)
  ) {
    issues.push("empty_label");
  }
  return {
    pending,
    kept: keptItems.length,
    added: draft.added.length,
    issues,
    canContinue: issues.length === 0,
  };
}

// --- Saving ---------------------------------------------------------------------------

/**
 * How a new extraction meets an existing card: "replace" (the AI feedback flow) swaps the
 * card's preferences for the new ones, keeping its id, service and professional; "merge"
 * adds to them; "separate" keeps a second card.
 */
export type SaveChoice = "merge" | "separate" | "replace";

export type Placement = "preference" | "timing" | "frequency";

export interface PlannedPreference {
  item: PreferenceItem;
  /** What the customer's words described; "customer" for an item they added themselves. */
  kind: PreferenceKind | "customer";
  placement: Placement;
  /** Why a timing or frequency item is kept as a separate preference instead of its slot. */
  keptSeparatelyBecause?: "slot_already_filled" | "another_item_filled_the_slot";
}

export interface SavePlan {
  category: ServiceCategory;
  /** "new" when there is no card for this service yet. */
  choice: SaveChoice | "new";
  /** The existing card being added to (merge), exactly as it was when planned. */
  targetCard: PreferenceCard | null;
  /** Items that will be added. */
  added: PlannedPreference[];
  /** Items not added because the same label and quote are already on the card. */
  alreadyOnCard: PlannedPreference[];
  /** Everything already on the card, all of which stays. */
  staying: PreferenceItem[];
  /** Extracted items the customer chose to remove. */
  removed: ExtractedDraftItem[];
  professional: { before: PreferredProfessional | null; after: PreferredProfessional | null };
  /** The card as it will be saved. */
  card: PreferenceCard;
}

/** The saved card linked to a professional, if any. */
export function cardForProfessional(
  cards: readonly PreferenceCard[],
  professionalId: string,
): PreferenceCard | null {
  return cards.find((card) => card.preferredProfessional?.id === professionalId) ?? null;
}

/**
 * The card a draft is saved into: the card of the draft's professional when it is linked
 * to one; otherwise (or when that professional has none yet) the service's card that
 * belongs to no other professional. Another professional's card is never chosen.
 */
export function targetCardFor(
  cards: readonly PreferenceCard[],
  draft: Pick<ReviewDraft, "category" | "linkProfessional" | "linkableProfessional">,
): PreferenceCard | null {
  const professional = draft.linkProfessional ? draft.linkableProfessional : null;
  if (professional !== null) {
    const own = cardForProfessional(cards, professional.id);
    if (own !== null) return own;
    return (
      cards.find(
        (card) => card.category === draft.category && card.preferredProfessional === null,
      ) ?? null
    );
  }
  return existingCardFor(cards, draft.category);
}

/** The first saved card for a service, which a new draft can be added to. */
export function existingCardFor(
  cards: readonly PreferenceCard[],
  category: ServiceCategory,
): PreferenceCard | null {
  return cards.find((card) => card.category === category) ?? null;
}

function normalise(text: string): string {
  return text.toLocaleLowerCase().replace(/\s+/gu, " ").trim();
}

/** Two preferences are the same only when both their label and their quote match. */
/** Two items with the same chip text are the same preference: a card never shows it twice. */
function sameness(item: Pick<PreferenceItem, "label">): string {
  return normalise(item.label);
}

function cardItems(card: PreferenceCard): PreferenceItem[] {
  return [
    ...card.preferences,
    ...(card.timing !== null ? [card.timing] : []),
    ...(card.frequency !== null ? [card.frequency] : []),
  ];
}

/**
 * Plans how a reviewed draft is saved. With an existing card for the service, the
 * customer must choose to merge into it or save a separate card; this function never
 * chooses for them. Nothing already on a card is removed or overwritten.
 */
export function planSave({
  draft,
  cards,
  choice,
  newId = createId,
}: {
  draft: ReviewDraft;
  cards: readonly PreferenceCard[];
  choice: SaveChoice | null;
  newId?: IdFactory;
}): SavePlan | null {
  if (!reviewStatus(draft).canContinue) return null;

  const existing = targetCardFor(cards, draft);
  if (existing !== null && choice === null) return null;
  const merging = existing !== null && choice === "merge";
  const replacing = existing !== null && choice === "replace";
  const planChoice: SavePlan["choice"] = existing === null ? "new" : (choice ?? "separate");

  const base: PreferenceCard = merging
    ? {
        ...existing,
        preferences: [...existing.preferences],
      }
    : replacing
      ? // Same card (id, service, professional), with only the new preferences.
        { ...existing, preferences: [], timing: null, frequency: null }
      : {
          id: newId("card"),
          category: draft.category,
          preferences: [],
          timing: null,
          frequency: null,
          preferredProfessional: null,
        };

  const seen = new Set(cardItems(base).map(sameness));
  const slotFilledBefore = { timing: base.timing !== null, frequency: base.frequency !== null };
  const added: PlannedPreference[] = [];
  const alreadyOnCard: PlannedPreference[] = [];

  const candidates: { item: PreferenceItem; kind: PlannedPreference["kind"] }[] = [
    ...draft.extracted
      .filter((item) => item.decision === "keep" && item.grounded)
      .map((item) => ({
        item: {
          id: newId("pref"),
          label: item.label.trim(),
          quote: item.quote,
          source: "ai" as const,
          ...(item.kind === "avoid" ? { avoid: true } : {}),
        },
        kind: item.kind,
      })),
    ...draft.added.map((item) => ({
      item: { id: newId("pref"), label: item.label.trim(), quote: "", source: "customer" as const },
      kind: "customer" as const,
    })),
  ];

  for (const { item, kind } of candidates) {
    const key = sameness(item);
    if (seen.has(key)) {
      alreadyOnCard.push({ item, kind, placement: "preference" });
      continue;
    }
    seen.add(key);

    if (kind === "timing" || kind === "frequency") {
      if (base[kind] === null) {
        base[kind] = item;
        added.push({ item, kind, placement: kind });
      } else {
        base.preferences.push(item);
        added.push({
          item,
          kind,
          placement: "preference",
          keptSeparatelyBecause: slotFilledBefore[kind]
            ? "slot_already_filled"
            : "another_item_filled_the_slot",
        });
      }
      continue;
    }

    base.preferences.push(item);
    added.push({ item, kind, placement: "preference" });
  }

  const before = merging || replacing ? existing.preferredProfessional : null;
  const after =
    draft.linkProfessional && draft.linkableProfessional !== null
      ? { ...draft.linkableProfessional }
      : before;
  base.preferredProfessional = after;

  return {
    category: draft.category,
    choice: planChoice,
    targetCard: merging || replacing ? existing : null,
    added,
    alreadyOnCard,
    staying: merging ? cardItems(existing) : [],
    removed: draft.extracted.filter((item) => item.decision === "remove"),
    professional: { before, after },
    card: base,
  };
}

/** The lookup fields of the draft a plan was made from. */
function planDraftKey(
  plan: SavePlan,
): Pick<ReviewDraft, "category" | "linkProfessional" | "linkableProfessional"> {
  const professional = plan.professional.after;
  return {
    category: plan.category,
    linkProfessional: professional !== null,
    linkableProfessional: professional,
  };
}

/**
 * Applies a plan to the cards as they are now. Returns null when the cards changed in a
 * way the customer has not seen (the merge target changed, or a card for this service
 * appeared or disappeared), so nothing is saved on a stale review.
 */
export function applySavePlan(
  cards: readonly PreferenceCard[],
  plan: SavePlan,
): PreferenceCard[] | null {
  if (plan.choice === "merge" || plan.choice === "replace") {
    const target = plan.targetCard;
    const targetNow = target === null ? null : cards.find((card) => card.id === target.id);
    if (target === null || targetNow === undefined || targetNow === null) return null;
    if (JSON.stringify(targetNow) !== JSON.stringify(target)) return null;
    // Only the target card changes; every other card stays exactly as it was.
    return cards.map((card) => (card.id === target.id ? plan.card : card));
  }

  // "new" was planned with no card to save into; one appearing since is a change.
  if (plan.choice === "new" && targetCardFor(cards, planDraftKey(plan)) !== null) return null;
  if (cards.some((card) => card.id === plan.card.id)) return null;
  return [...cards, plan.card];
}
