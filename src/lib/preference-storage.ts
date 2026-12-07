import {
  INITIAL_PREFERENCE_CARDS,
  SERVICE_CATEGORIES,
  type PreferenceCard,
  type PreferenceItem,
} from "@/data/sample";

const STORAGE_KEY = "preference-card:sample-v1";

function cloneInitialCards(): PreferenceCard[] {
  return INITIAL_PREFERENCE_CARDS.map((card) => ({
    ...card,
    preferences: card.preferences.map((preference) => ({ ...preference })),
    timing: card.timing ? { ...card.timing } : null,
    frequency: card.frequency ? { ...card.frequency } : null,
  }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPreferenceItem(value: unknown): value is PreferenceItem {
  if (!isRecord(value)) return false;
  return (
    typeof value["id"] === "string" &&
    typeof value["label"] === "string" &&
    typeof value["quote"] === "string" &&
    (value["source"] === "ai" || value["source"] === "customer")
  );
}

function isPreferenceCard(value: unknown): value is PreferenceCard {
  if (!isRecord(value)) return false;
  const category = value["category"];
  const preferences = value["preferences"];
  const timing = value["timing"];
  const frequency = value["frequency"];

  return (
    typeof value["id"] === "string" &&
    typeof value["professionalId"] === "string" &&
    typeof value["professionalName"] === "string" &&
    SERVICE_CATEGORIES.some((supportedCategory) => supportedCategory === category) &&
    Array.isArray(preferences) &&
    preferences.every(isPreferenceItem) &&
    (timing === null || isPreferenceItem(timing)) &&
    (frequency === null || isPreferenceItem(frequency))
  );
}

function parseCards(value: unknown): PreferenceCard[] | null {
  return Array.isArray(value) && value.every(isPreferenceCard) ? value : null;
}

export function loadPreferenceCards(): PreferenceCard[] {
  if (typeof window === "undefined") return cloneInitialCards();

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      const sampleCards = cloneInitialCards();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleCards));
      return sampleCards;
    }

    const parsedCards = parseCards(JSON.parse(stored) as unknown);
    if (parsedCards !== null) return parsedCards;
  } catch {
    return cloneInitialCards();
  }

  const sampleCards = cloneInitialCards();
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleCards));
  } catch {
    return sampleCards;
  }
  return sampleCards;
}

export function savePreferenceCards(cards: readonly PreferenceCard[]): boolean {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
    return true;
  } catch {
    return false;
  }
}