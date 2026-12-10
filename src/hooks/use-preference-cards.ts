import { useCallback, useEffect, useState } from "react";

import {
  STORAGE_KEY,
  backUpAndResetStorage,
  loadPreferenceCards,
  parseStoredCards,
  resetDemoStorage,
  savePreferenceCards,
  type StorageLoadResult,
} from "@/lib/preference-storage";
import type { PreferenceCard } from "@/data/sample";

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

/** What a save or delete did. Nothing is written unless the status is "saved". */
export type CommitResult =
  | { status: "saved"; cards: PreferenceCard[] }
  /** The saved cards changed since the customer reviewed them; nothing was written. */
  | { status: "changed" }
  | {
      status: "failed";
      reason: "unavailable" | "corrupted" | "invalid_cards" | "write_failed";
    };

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
  /**
   * Re-reads the saved cards, applies `update` to them and saves the result. `update`
   * returns null when the fresh cards differ from what the customer reviewed, and then
   * nothing is written. Never writes over unreadable data.
   */
  commitCards: (update: (current: PreferenceCard[]) => PreferenceCard[] | null) => CommitResult;
  /** Deletes one card (after the customer has confirmed). */
  deleteCard: (cardId: string) => CommitResult;
  /** Reset demo (after the evaluator has confirmed): back to the initial sample cards. */
  resetDemo: () => boolean;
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

  const commitCards = useCallback(
    (update: (current: PreferenceCard[]) => PreferenceCard[] | null): CommitResult => {
      // Always work from what is stored now, never from an earlier read.
      const fresh = loadPreferenceCards();
      if (fresh.status !== "ready") {
        setState(fresh);
        return {
          status: "failed",
          reason: fresh.status === "corrupted" ? "corrupted" : "unavailable",
        };
      }

      const next = update(fresh.cards);
      if (next === null) {
        setState(fresh);
        return { status: "changed" };
      }

      const saved = savePreferenceCards(next);
      if (!saved.ok) {
        reload();
        switch (saved.reason) {
          case "invalid_cards":
            return { status: "failed", reason: "invalid_cards" };
          case "corrupted_storage":
            return { status: "failed", reason: "corrupted" };
          case "no_browser":
            return { status: "failed", reason: "unavailable" };
          case "write_failed":
            return { status: "failed", reason: "write_failed" };
        }
      }
      setState({ status: "ready", cards: next, origin: "stored" });
      return { status: "saved", cards: next };
    },
    [reload],
  );

  const deleteCard = useCallback(
    (cardId: string) =>
      commitCards((current) =>
        current.some((card) => card.id === cardId)
          ? current.filter((card) => card.id !== cardId)
          : null,
      ),
    [commitCards],
  );

  const resetDemo = useCallback((): boolean => {
    const result = resetDemoStorage();
    reload();
    return result.ok;
  }, [reload]);

  return { state, reload, recoverCorruptedStorage, commitCards, deleteCard, resetDemo };
}
