import {
  INITIAL_PREFERENCE_CARDS,
  SERVICE_CATEGORIES,
  type PreferenceCard,
  type PreferenceItem,
  type PreferredProfessional,
} from "@/data/sample";

/**
 * The key names the demo's data, not only its format. It changed when the starting cards
 * changed (Priya no longer starts with a card; Rahul does), so a browser that saved the
 * older demo data starts again from the current data instead of keeping Priya's old card.
 */
export const STORAGE_KEY = "preference-card:sample-v2";
/** Earlier demo data, removed when the current data is first written. */
export const RETIRED_STORAGE_KEYS = ["preference-card:sample-v1"] as const;
export const CORRUPTED_BACKUP_KEY_PREFIX = "preference-card:corrupted-backup:";
export const STORAGE_FORMAT_VERSION = 2;

/**
 * Storage formats:
 * - Version 1 (legacy): a bare array of cards with top-level `professionalId` and
 *   `professionalName`. Read and migrated in memory; never written again.
 * - Version 2 (current): `{ version: 2, cards }`, where each card has an optional
 *   `preferredProfessional`.
 */
interface StoredEnvelope {
  version: typeof STORAGE_FORMAT_VERSION;
  cards: PreferenceCard[];
}

export type StorageCorruptionReason = "invalid_json" | "invalid_shape" | "unsupported_version";

export type ParsedStorage =
  | { ok: true; cards: PreferenceCard[]; migrated: boolean }
  | { ok: false; reason: StorageCorruptionReason };

export type StorageLoadResult =
  | {
      status: "ready";
      cards: PreferenceCard[];
      /** stored: current format · migrated: legacy format read without rewriting ·
       * initialised_sample: first visit, sample cards written. */
      origin: "stored" | "migrated" | "initialised_sample";
    }
  | { status: "unavailable"; cards: []; reason: "no_browser" | "storage_error" }
  | { status: "corrupted"; cards: []; reason: StorageCorruptionReason };

export type StorageSaveResult =
  | { ok: true }
  | {
      ok: false;
      reason: "no_browser" | "invalid_cards" | "corrupted_storage" | "write_failed";
    };

export type StorageResetResult =
  | { ok: true; backupKey: string | null }
  | { ok: false; reason: "no_browser" | "backup_failed" | "write_failed" };

function cloneInitialCards(): PreferenceCard[] {
  return INITIAL_PREFERENCE_CARDS.map((card) => ({
    ...card,
    preferences: card.preferences.map((preference) => ({ ...preference })),
    timing: card.timing ? { ...card.timing } : null,
    frequency: card.frequency ? { ...card.frequency } : null,
    preferredProfessional: card.preferredProfessional ? { ...card.preferredProfessional } : null,
  }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPreferenceItem(value: unknown): value is PreferenceItem {
  if (!isRecord(value)) return false;
  const quote = value["quote"];
  const source = value["source"];
  return (
    typeof value["id"] === "string" &&
    typeof value["label"] === "string" &&
    typeof quote === "string" &&
    (value["avoid"] === undefined || typeof value["avoid"] === "boolean") &&
    (source === "customer" ||
      // An AI-derived preference must keep the customer's exact words it came from.
      (source === "ai" && quote.trim().length > 0))
  );
}

function isPreferredProfessional(value: unknown): value is PreferredProfessional {
  return (
    isRecord(value) &&
    typeof value["id"] === "string" &&
    value["id"].length > 0 &&
    typeof value["name"] === "string" &&
    value["name"].length > 0
  );
}

function hasValidCardBody(value: Record<string, unknown>): boolean {
  const category = value["category"];
  const preferences = value["preferences"];
  const timing = value["timing"];
  const frequency = value["frequency"];

  return (
    typeof value["id"] === "string" &&
    SERVICE_CATEGORIES.some((supportedCategory) => supportedCategory === category) &&
    Array.isArray(preferences) &&
    preferences.every(isPreferenceItem) &&
    (timing === null || isPreferenceItem(timing)) &&
    (frequency === null || isPreferenceItem(frequency))
  );
}

export function isPreferenceCard(value: unknown): value is PreferenceCard {
  if (!isRecord(value) || !hasValidCardBody(value)) return false;
  const professional = value["preferredProfessional"];
  return professional === null || isPreferredProfessional(professional);
}

interface LegacyPreferenceCard {
  id: string;
  professionalId: string;
  professionalName: string;
  category: PreferenceCard["category"];
  preferences: PreferenceItem[];
  timing: PreferenceItem | null;
  frequency: PreferenceItem | null;
}

function isLegacyPreferenceCard(value: unknown): value is LegacyPreferenceCard {
  return (
    isRecord(value) &&
    hasValidCardBody(value) &&
    typeof value["professionalId"] === "string" &&
    typeof value["professionalName"] === "string"
  );
}

function migrateLegacyCard(card: LegacyPreferenceCard): PreferenceCard {
  const preferredProfessional =
    card.professionalId.length > 0 && card.professionalName.length > 0
      ? { id: card.professionalId, name: card.professionalName }
      : null;
  return {
    id: card.id,
    category: card.category,
    preferences: card.preferences,
    timing: card.timing,
    frequency: card.frequency,
    preferredProfessional,
  };
}

/** Parses a stored value without side effects. Any invalid card marks the whole value as corrupted. */
export function parseStoredCards(raw: string): ParsedStorage {
  let value: unknown;
  try {
    value = JSON.parse(raw) as unknown;
  } catch {
    return { ok: false, reason: "invalid_json" };
  }

  if (Array.isArray(value)) {
    return value.every(isLegacyPreferenceCard)
      ? { ok: true, cards: value.map(migrateLegacyCard), migrated: true }
      : { ok: false, reason: "invalid_shape" };
  }

  if (isRecord(value) && typeof value["version"] === "number") {
    if (value["version"] !== STORAGE_FORMAT_VERSION) {
      return { ok: false, reason: "unsupported_version" };
    }
    const cards = value["cards"];
    return Array.isArray(cards) && cards.every(isPreferenceCard)
      ? { ok: true, cards, migrated: false }
      : { ok: false, reason: "invalid_shape" };
  }

  return { ok: false, reason: "invalid_shape" };
}

function serialise(cards: readonly PreferenceCard[]): string {
  const envelope: StoredEnvelope = { version: STORAGE_FORMAT_VERSION, cards: [...cards] };
  return JSON.stringify(envelope);
}

function getStorage(): Storage | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

/**
 * Loads saved cards. Sample cards are written only on a first visit (nothing stored under
 * the current key), and any earlier demo data is then removed.
 * Corrupted or unreadable data is reported and left exactly as it is.
 */
export function loadPreferenceCards(): StorageLoadResult {
  const storage = getStorage();
  if (storage === null) return { status: "unavailable", cards: [], reason: "no_browser" };

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { status: "unavailable", cards: [], reason: "storage_error" };
  }

  if (raw === null) {
    const sampleCards = cloneInitialCards();
    try {
      storage.setItem(STORAGE_KEY, serialise(sampleCards));
      // Older demo data (for example Priya's former starting card) is not carried over.
      for (const key of RETIRED_STORAGE_KEYS) storage.removeItem(key);
    } catch {
      return { status: "unavailable", cards: [], reason: "storage_error" };
    }
    return { status: "ready", cards: sampleCards, origin: "initialised_sample" };
  }

  const parsed = parseStoredCards(raw);
  if (!parsed.ok) return { status: "corrupted", cards: [], reason: parsed.reason };
  return { status: "ready", cards: parsed.cards, origin: parsed.migrated ? "migrated" : "stored" };
}

/** Saves cards in the current format. Refuses to overwrite a stored value that is corrupted. */
export function savePreferenceCards(cards: readonly PreferenceCard[]): StorageSaveResult {
  const storage = getStorage();
  if (storage === null) return { ok: false, reason: "no_browser" };
  if (!cards.every(isPreferenceCard)) return { ok: false, reason: "invalid_cards" };

  try {
    const existing = storage.getItem(STORAGE_KEY);
    if (existing !== null && !parseStoredCards(existing).ok) {
      return { ok: false, reason: "corrupted_storage" };
    }
    storage.setItem(STORAGE_KEY, serialise(cards));
    return { ok: true };
  } catch {
    return { ok: false, reason: "write_failed" };
  }
}

const MAX_BACKUP_KEY_ATTEMPTS = 100;

/** A backup key that is not already in use, so an earlier backup is never overwritten. */
function unusedBackupKey(storage: Storage, baseKey: string): string | null {
  for (let attempt = 1; attempt <= MAX_BACKUP_KEY_ATTEMPTS; attempt += 1) {
    const key = attempt === 1 ? baseKey : `${baseKey}#${attempt}`;
    if (storage.getItem(key) === null) return key;
  }
  return null;
}

/**
 * Explicit recovery, only for a customer-confirmed action: copies the current stored
 * value to a backup key, then starts an empty list. Nothing is removed if the backup
 * cannot be written, and sample cards are never used to replace existing data.
 */
export function backUpAndResetStorage(now: Date = new Date()): StorageResetResult {
  const storage = getStorage();
  if (storage === null) return { ok: false, reason: "no_browser" };

  let backupKey: string | null = null;
  try {
    const existing = storage.getItem(STORAGE_KEY);
    if (existing !== null) {
      backupKey = unusedBackupKey(storage, `${CORRUPTED_BACKUP_KEY_PREFIX}${now.toISOString()}`);
      if (backupKey === null) return { ok: false, reason: "backup_failed" };
      storage.setItem(backupKey, existing);
      // Confirm the backup holds the original value before anything is reset.
      if (storage.getItem(backupKey) !== existing) return { ok: false, reason: "backup_failed" };
    }
  } catch {
    return { ok: false, reason: "backup_failed" };
  }

  try {
    storage.setItem(STORAGE_KEY, serialise([]));
  } catch {
    return { ok: false, reason: "write_failed" };
  }
  return { ok: true, backupKey };
}

/** Everything the prototype keeps in this browser starts with this prefix. */
export const STORAGE_KEY_PREFIX = "preference-card:";

export type DemoResetResult =
  { ok: true; cards: PreferenceCard[] } | { ok: false; reason: "no_browser" | "write_failed" };

/**
 * Reset demo, only after the evaluator confirms it: removes every key this prototype
 * stored (cards, and any backup copies, so no old card survives under another key), then
 * writes the initial sample cards. Deterministic and repeatable. Professionals, bookings
 * and availability are sample data in code (availability follows the current date), so
 * there is nothing else to restore.
 */
export function resetDemoStorage(): DemoResetResult {
  const storage = getStorage();
  if (storage === null) return { ok: false, reason: "no_browser" };
  try {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key !== null && key.startsWith(STORAGE_KEY_PREFIX)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
    const cards = cloneInitialCards();
    storage.setItem(STORAGE_KEY, serialise(cards));
    return { ok: true, cards };
  } catch {
    return { ok: false, reason: "write_failed" };
  }
}
