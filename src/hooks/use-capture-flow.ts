import { useCallback, useReducer, useRef } from "react";

import type { ExtractionResult } from "@/lib/extraction-contract";
import { extractPreferences } from "@/lib/extract-preferences.functions";
import {
  INITIAL_FLOW_STATE,
  flowReducer,
  planSubmission,
  type CaptureIssue,
  type FlowAction,
  type FlowState,
} from "@/lib/preference-flow";

export interface UseCaptureFlow {
  state: FlowState;
  dispatch: (action: Exclude<FlowAction, { type: "submit" | "result" | "request_failed" }>) => void;
  /**
   * Submits the current draft. Returns the problems to show when it is invalid. A low
   * rating goes to safety at once and nothing is sent. Repeated calls while a request is
   * in flight do nothing.
   */
  submit: () => CaptureIssue[];
}

/**
 * The capture flow with its one side effect: calling the extraction server function.
 * State is mirrored in a ref and updated synchronously, so a double click cannot send a
 * second request, and each response is matched to its request id so a stale response
 * can never replace a newer one.
 */
export function useCaptureFlow(
  extract: (request: { data: unknown }) => Promise<ExtractionResult> = extractPreferences,
): UseCaptureFlow {
  const [state, setState] = useReducer(
    (_previous: FlowState, next: FlowState) => next,
    INITIAL_FLOW_STATE,
  );
  const stateRef = useRef<FlowState>(INITIAL_FLOW_STATE);
  const requestCounter = useRef(0);

  const apply = useCallback((action: FlowAction) => {
    const next = flowReducer(stateRef.current, action);
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
  }, []);

  const submit = useCallback((): CaptureIssue[] => {
    const current = stateRef.current;
    if (current.status !== "editing") return [];

    const plan = planSubmission(current.input);
    if (plan.kind === "invalid") return plan.issues;

    requestCounter.current += 1;
    const requestId = requestCounter.current;
    apply({ type: "submit", requestId });
    if (plan.kind === "local_safety") return [];

    extract({ data: plan.request }).then(
      (result) => apply({ type: "result", requestId, result }),
      () => apply({ type: "request_failed", requestId }),
    );
    return [];
  }, [apply, extract]);

  return { state, dispatch: apply, submit };
}
