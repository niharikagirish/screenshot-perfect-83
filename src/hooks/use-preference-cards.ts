import { useCallback, useEffect, useState } from "react";

import {
  STORAGE_KEY,
  backUpAndResetStorage,
  loadPreferenceCards,
  parseStoredCards,
  type StorageLoadResult,
} from "@/lib/preference-storage";

/**
 * Saved cards as the UI sees them. "loading" covers the first render: localStorage is
 * only read after mount, so the server and the first browser render always match.
 */
export type PreferenceCardsState = { status: "loading" } | StorageLoadResult;

/** What a customer-confirmed recovery did. */
export type RecoveryResult =
  /** The unreadable value was backed up (when there was one), then an empty list started. */
  | { status: "reset"; backupKey: string | null }
  /** The stored value is no longer unreadable (another tab fixed or replaced it): nothing changed. */
  | { status: "not_needed" }
  /** Nothing was reset. */
  | { status: "failed"; reason: "no_browser" | "storage_error" | "backup_failed" | "write_failed" };

export interface UsePreferenceCards {
  state: PreferenceCardsState;
  /** Reads storage again. */
  reload: () => void;
  /**
   * Customer-confirmed recovery only. Re-reads storage first and resets only if the
   * stored value is still unreadable; then backs it up and starts an empty list. Nothing
   * is reset if the backup fails.
   */
  recoverCorruptedStorage: () => RecoveryResult;
}

type CurrentStoredValue = "corrupted" | "readable" | "empty" | "unavailable";

/**
 * Side-effect-free check of what is stored right now. Unlike `loadPreferenceCards`, it
 * never writes sample cards, so it is safe to call just before a reset.
 */
function inspectStoredValue(): CurrentStoredValue {
  if (typeof window === "undefined") return "unavailable";
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return "unavailable";
  }
  if (raw === null) return "empty";
  return parseStoredCards(raw).ok ? "readable" : "corrupted";
}

export function usePreferenceCards(): UsePreferenceCards {
  const [state, setState] = useState<PreferenceCardsState>({ status: "loading" });

  const reload = useCallback(() => {
    setState(loadPreferenceCards());
  }, []);

  useEffect(() => {
    reload();

    // Keep in step with changes made in another tab.
    function handleStorage(event: StorageEvent) {
      if (event.key === null || event.key === STORAGE_KEY) reload();
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [reload]);

  const recoverCorruptedStorage = useCallback((): RecoveryResult => {
    // The screen may be showing an earlier read: another tab can have written valid cards
    // since. Only a value that is unreadable right now is ever backed up and replaced.
    const current = inspectStoredValue();
    if (current === "unavailable") {
      reload();
      return { status: "failed", reason: "storage_error" };
    }
    if (current !== "corrupted") {
      reload();
      return { status: "not_needed" };
    }

    const result = backUpAndResetStorage();
    if (!result.ok) return { status: "failed", reason: result.reason };
    reload();
    return { status: "reset", backupKey: result.backupKey };
  }, [reload]);

  return { state, reload, recoverCorruptedStorage };
}
