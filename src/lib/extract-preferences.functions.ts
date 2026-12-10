import { createServerFn } from "@tanstack/react-start";

import type { ExtractionResult } from "@/lib/extraction-contract";
import { runExtraction } from "@/lib/extract-preferences";

/**
 * The browser's only entry point for preference extraction. A thin wrapper: all rules
 * live in `runExtraction`, and every message that passes the local safety rules is read
 * by the real model through Lovable's AI Gateway. The key never leaves the server.
 */
export const extractPreferences = createServerFn({ method: "POST" })
  // Input is checked inside runExtraction so that bad input returns a status, not a throw.
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<ExtractionResult> => {
    const { callPreferenceModel } = await import("@/lib/ai/gateway.server");
    return runExtraction(data, { callModel: (request) => callPreferenceModel(request) });
  });
