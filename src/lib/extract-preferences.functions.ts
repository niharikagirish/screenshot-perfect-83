import { createServerFn } from "@tanstack/react-start";

import type { ExtractionResult } from "@/lib/extraction-contract";
import { runExtraction } from "@/lib/extract-preferences";

/**
 * The browser's only entry point for preference extraction. A thin wrapper: all rules
 * live in `runExtraction`. The server decides the mode: demo only when it confirms that
 * no AI key is configured. The key's value never leaves the server.
 */
export const extractPreferences = createServerFn({ method: "POST" })
  // Input is checked inside runExtraction so that bad input returns a status, not a throw.
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<ExtractionResult> => {
    const { callPreferenceModel, isAiConfigured } = await import("@/lib/ai/gateway.server");

    if (!isAiConfigured()) return runExtraction(data, { mode: "demo" });
    return runExtraction(data, {
      mode: "ai",
      callModel: (request) => callPreferenceModel(request),
    });
  });
