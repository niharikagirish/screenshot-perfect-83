import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { INITIAL_PREFERENCE_CARDS } from "@/data/sample";
import { usePreferenceCards, type RecoveryResult } from "@/hooks/use-preference-cards";
import { CORRUPTED_BACKUP_KEY_PREFIX, STORAGE_KEY } from "@/lib/preference-storage";

describe("usePreferenceCards", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("starts in loading, then reads storage after mount", async () => {
    const { result } = renderHook(() => usePreferenceCards());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    const state = result.current.state;
    expect(state.status === "ready" && state.cards.map((card) => card.id)).toEqual(
      INITIAL_PREFERENCE_CARDS.map((card) => card.id),
    );
  });

  it("reports corrupted storage without changing it", async () => {
    window.localStorage.setItem(STORAGE_KEY, "{not json");
    const { result } = renderHook(() => usePreferenceCards());
    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: "corrupted",
        cards: [],
        reason: "invalid_json",
      }),
    );
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("{not json");
  });

  it("reports unavailable storage", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const { result } = renderHook(() => usePreferenceCards());
    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: "unavailable",
        cards: [],
        reason: "storage_error",
      }),
    );
  });

  it("backs up and resets storage that is still unreadable, then shows the empty list", async () => {
    window.localStorage.setItem(STORAGE_KEY, "{not json");
    const { result } = renderHook(() => usePreferenceCards());
    await waitFor(() => expect(result.current.state.status).toBe("corrupted"));

    let recovery: RecoveryResult | undefined;
    act(() => {
      recovery = result.current.recoverCorruptedStorage();
    });

    expect(recovery?.status).toBe("reset");
    const backupKey = recovery?.status === "reset" ? recovery.backupKey : null;
    expect(backupKey?.startsWith(CORRUPTED_BACKUP_KEY_PREFIX)).toBe(true);
    expect(window.localStorage.getItem(backupKey ?? "")).toBe("{not json");
    expect(result.current.state).toEqual({ status: "ready", cards: [], origin: "stored" });
  });

  it("does not reset cards another tab made readable after the corrupted load", async () => {
    window.localStorage.setItem(STORAGE_KEY, "{not json");
    const { result } = renderHook(() => usePreferenceCards());
    await waitFor(() => expect(result.current.state.status).toBe("corrupted"));

    // Another tab writes valid cards; no storage event has reached this tab yet.
    const valid = JSON.stringify({ version: 2, cards: INITIAL_PREFERENCE_CARDS });
    window.localStorage.setItem(STORAGE_KEY, valid);
    const keysBefore = Object.keys(window.localStorage).sort();

    let recovery: RecoveryResult | undefined;
    act(() => {
      recovery = result.current.recoverCorruptedStorage();
    });

    expect(recovery).toEqual({ status: "not_needed" });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(valid);
    expect(Object.keys(window.localStorage).sort()).toEqual(keysBefore);
    expect(result.current.state).toMatchObject({ status: "ready", origin: "stored" });
  });

  it("changes nothing when storage cannot be read at the moment of recovery", async () => {
    window.localStorage.setItem(STORAGE_KEY, "{not json");
    const { result } = renderHook(() => usePreferenceCards());
    await waitFor(() => expect(result.current.state.status).toBe("corrupted"));

    const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    let recovery: RecoveryResult | undefined;
    act(() => {
      recovery = result.current.recoverCorruptedStorage();
    });
    expect(recovery).toEqual({ status: "failed", reason: "storage_error" });
    expect(setItem).not.toHaveBeenCalled();
    getItem.mockRestore();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("{not json");
  });

  it("re-reads when another tab changes the saved cards", async () => {
    const { result } = renderHook(() => usePreferenceCards());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, cards: [] }));
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    });
    expect(result.current.state).toEqual({ status: "ready", cards: [], origin: "stored" });
  });
});
