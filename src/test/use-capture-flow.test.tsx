import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useCaptureFlow } from "@/hooks/use-capture-flow";
import type { ExtractionResult } from "@/lib/extraction-contract";

vi.mock("@/lib/extract-preferences.functions", () => ({ extractPreferences: vi.fn() }));

const spaMessage = "Medium pressure worked well, and I liked that you started with my feet.";

const cardResult: ExtractionResult = {
  status: "ok",
  mode: "ai",
  decidedBy: "ai_model",
  route: "card",
  category: "Spa",
  preferences: [{ kind: "preference", quote: "Medium pressure", label: "Medium pressure" }],
};

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useCaptureFlow", () => {
  it("sends one request however many times submit is pressed", async () => {
    const pending = deferred<ExtractionResult>();
    const extract = vi.fn(() => pending.promise);
    const { result } = renderHook(() => useCaptureFlow(extract));

    act(() => {
      result.current.dispatch({ type: "start", entry: "describe", category: "Spa" });
      result.current.dispatch({ type: "edit", patch: { message: spaMessage } });
    });
    act(() => {
      result.current.submit();
      result.current.submit();
      result.current.submit();
    });
    expect(extract).toHaveBeenCalledTimes(1);
    expect(extract).toHaveBeenCalledWith({
      data: { message: spaMessage, rating: null, categoryHint: "Spa" },
    });
    expect(result.current.state.status).toBe("submitting");

    await act(async () => {
      pending.resolve(cardResult);
      await pending.promise;
    });
    expect(result.current.state).toMatchObject({ status: "done", outcome: { kind: "review" } });
  });

  it("ignores a stale response after the customer starts again", async () => {
    const first = deferred<ExtractionResult>();
    const second = deferred<ExtractionResult>();
    const extract = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useCaptureFlow(extract));

    act(() => {
      result.current.dispatch({ type: "start", entry: "describe", category: "Spa" });
      result.current.dispatch({ type: "edit", patch: { message: spaMessage } });
    });
    act(() => {
      result.current.submit();
    });
    act(() => {
      result.current.dispatch({ type: "start", entry: "describe", category: "Spa" });
      result.current.dispatch({ type: "edit", patch: { message: "It was nice, thank you." } });
    });
    act(() => {
      result.current.submit();
    });

    await act(async () => {
      first.resolve(cardResult);
      await first.promise;
    });
    expect(result.current.state.status).toBe("submitting");

    await act(async () => {
      second.resolve({ ...cardResult, route: "no_preferences", preferences: [] });
      await second.promise;
    });
    expect(result.current.state).toMatchObject({ outcome: { kind: "no_preferences" } });
  });

  it("never sends the customer's words for a 1–3 star rating", () => {
    const extract = vi.fn();
    const { result } = renderHook(() => useCaptureFlow(extract));
    act(() => {
      result.current.dispatch({
        type: "start",
        entry: "recent_booking",
        category: "Spa",
        bookingId: "booking-spa",
      });
      result.current.dispatch({ type: "edit", patch: { rating: 3, message: spaMessage } });
    });
    act(() => {
      result.current.submit();
    });
    expect(extract).not.toHaveBeenCalled();
    expect(result.current.state).toMatchObject({
      status: "done",
      outcome: { kind: "safety", decidedBy: "rating", mode: null },
    });
  });

  it("reports invalid input without sending anything", () => {
    const extract = vi.fn();
    const { result } = renderHook(() => useCaptureFlow(extract));
    act(() => {
      result.current.dispatch({ type: "start", entry: "describe" });
    });
    let issues: string[] = [];
    act(() => {
      issues = result.current.submit();
    });
    expect(issues).toEqual(["category_required", "message_required"]);
    expect(extract).not.toHaveBeenCalled();
  });

  it("turns a failed request into an honest outcome", async () => {
    const pending = deferred<ExtractionResult>();
    const { result } = renderHook(() => useCaptureFlow(() => pending.promise));
    act(() => {
      result.current.dispatch({ type: "start", entry: "describe", category: "Spa" });
      result.current.dispatch({ type: "edit", patch: { message: spaMessage } });
    });
    act(() => {
      result.current.submit();
    });
    await act(async () => {
      pending.reject(new Error("offline"));
      await pending.promise.catch(() => undefined);
    });
    expect(result.current.state).toMatchObject({ outcome: { kind: "request_failed" } });
  });
});
