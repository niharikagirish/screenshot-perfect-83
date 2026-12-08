import type {
  PreferenceCard,
  PreferenceItem,
  PreferredProfessional,
  ServiceCategory,
} from "@/data/sample";
import { createId, type IdFactory } from "@/lib/card-draft";

/** The longest preference a customer can type when editing a card. */
export const MAX_EDITED_LABEL_LENGTH = 80;

/** One row of the inline editor: an existing preference (by id) or a new one (id null). */
export interface EditRow {
  id: string | null;
  label: string;
}

export type CardEditResult =
  { ok: true; card: PreferenceCard } | { ok: false; reason: "empty" | "too_long" };

function normalise(text: string): string {
  return text.toLocaleLowerCase().replace(/\s+/gu, " ").trim();
}

/** "Avoid scented products" marks something the customer doesn't want. */
export function isAvoidLabel(label: string): boolean {
  return /^avoid\s+\S/iu.test(label.trim());
}

/**
 * An empty card for a professional who has none yet. It is never stored as it is: the
 * customer's first save adds their own preferences (at least one) through applyCardEdit.
 */
export function blankCardFor(
  category: ServiceCategory,
  professional: PreferredProfessional,
  newId: IdFactory = createId,
): PreferenceCard {
  return {
    id: newId("card"),
    category,
    preferences: [],
    timing: null,
    frequency: null,
    preferredProfessional: professional,
  };
}

/** The editor's starting rows: the card's preferences, in order. */
export function editRowsFor(card: PreferenceCard): EditRow[] {
  return card.preferences.map((item) => ({ id: item.id, label: item.label }));
}

/**
 * Applies the customer's explicit edits to a card. Only the rows given are kept: a row the
 * customer removed is gone, and nothing else is. An unchanged row keeps its item exactly,
 * including the customer's original words. A changed or new row becomes the customer's own
 * wording (its old quote no longer describes it). Empty rows are ignored and repeated
 * preferences are kept once. The card's service, timing, frequency and preferred
 * professional are preserved. A card needs at least one preference.
 */
export function applyCardEdit(
  card: PreferenceCard,
  rows: readonly EditRow[],
  newId: IdFactory = createId,
): CardEditResult {
  const existing = new Map(card.preferences.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const preferences: PreferenceItem[] = [];

  for (const row of rows) {
    const label = row.label.replace(/\s+/gu, " ").trim();
    if (label.length === 0) continue;
    if (label.length > MAX_EDITED_LABEL_LENGTH) return { ok: false, reason: "too_long" };
    const key = normalise(label);
    if (seen.has(key)) continue;
    seen.add(key);

    const before = row.id === null ? undefined : existing.get(row.id);
    if (before !== undefined && before.label === label) {
      preferences.push(before);
      continue;
    }
    const avoid = isAvoidLabel(label);
    preferences.push({
      id: before?.id ?? newId("pref"),
      label,
      quote: "",
      source: "customer",
      ...(avoid ? { avoid: true } : {}),
    });
  }

  if (preferences.length === 0) return { ok: false, reason: "empty" };
  return { ok: true, card: { ...card, preferences } };
}
