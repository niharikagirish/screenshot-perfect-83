import { STORAGE_KEY_PREFIX } from "@/lib/preference-storage";

/**
 * Entry A's "Don't ask me again": after a 3–5 star rating, no Preference Card prompt.
 * Kept in this browser under the prototype's prefix, so Reset demo removes it with
 * everything else. If the browser refuses storage, it lasts until the page is closed.
 * Entry B and Entry C never read it.
 */
export const CARD_PROMPT_OPT_OUT_KEY = `${STORAGE_KEY_PREFIX}card-prompt-opt-out`;

let inMemoryOptOut = false;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function isCardPromptOptedOut(): boolean {
  try {
    const stored = storage()?.getItem(CARD_PROMPT_OPT_OUT_KEY);
    if (stored === "1") return true;
  } catch {
    // Storage refused: fall back to this page's memory.
  }
  return inMemoryOptOut;
}

export function optOutOfCardPrompt(): void {
  inMemoryOptOut = true;
  try {
    storage()?.setItem(CARD_PROMPT_OPT_OUT_KEY, "1");
  } catch {
    // Kept in memory only.
  }
}

export function clearCardPromptOptOut(): void {
  inMemoryOptOut = false;
  try {
    storage()?.removeItem(CARD_PROMPT_OPT_OUT_KEY);
  } catch {
    // Nothing stored to clear.
  }
}
