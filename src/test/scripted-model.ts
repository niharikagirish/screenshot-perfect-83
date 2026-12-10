import { EXAMPLE_PHRASES } from "@/data/example-phrases";
import type { ServiceCategory } from "@/data/sample";
import type { AiFailureReason, ModelCallOutcome } from "@/lib/extraction-contract";
import type { PreferenceKind } from "@/lib/preference-domain";

/**
 * SCRIPTED TEST FIXTURE, NOT AI. Fixed answers standing in for the live model in
 * automated tests, so that every rule after the model (schema validation, grounding,
 * safety, labels, saving) runs for real. Passing tests prove the app handles these
 * answers correctly; they say nothing about what the live model answers. Lives under
 * src/test only: nothing in the app imports it.
 */
type Item = readonly [PreferenceKind, string];

const [SPA_EXAMPLE = "", SPA_AVOID_EXAMPLE = ""] = EXAMPLE_PHRASES.Spa;
const [GROOMING_EXAMPLE = ""] = EXAMPLE_PHRASES["Men's grooming"];
const [BATHROOM_EXAMPLE = "", BATHROOM_AVOID_EXAMPLE = ""] = EXAMPLE_PHRASES["Bathroom cleaning"];

/** What the scripted model "extracts" for each known message. Unknown messages: nothing. */
export const SCRIPTED_ANSWERS: ReadonlyMap<string, readonly Item[]> = new Map<
  string,
  readonly Item[]
>([
  [
    SPA_EXAMPLE,
    [
      ["preference", "Medium pressure"],
      ["preference", "fragrance-free oil"],
      ["preference", "feet first"],
      ["preference", "Swedish technique"],
    ],
  ],
  [
    SPA_AVOID_EXAMPLE,
    [
      ["avoid", "scented products"],
      ["preference", "hot towel at the end"],
    ],
  ],
  [
    GROOMING_EXAMPLE,
    [
      ["preference", "low fade"],
      ["preference", "sharp beard line"],
      ["avoid", "hair products"],
    ],
  ],
  [BATHROOM_EXAMPLE, [["preference", "Clean bathroom surfaces thoroughly"]]],
  [BATHROOM_AVOID_EXAMPLE, [["avoid", "strongly scented cleaning products"]]],
  [
    "Sunita scrubbed the grout carefully and left the floor dry.",
    [
      ["preference", "scrubbed the grout carefully"],
      ["preference", "left the floor dry"],
    ],
  ],
  [
    "I prefer light pressure and please avoid scented oils.",
    [
      ["preference", "light pressure"],
      ["avoid", "scented oils"],
    ],
  ],
  // The brief's free-text inputs.
  [
    "I prefer medium pressure and fragrance-free products.",
    [
      ["preference", "medium pressure"],
      ["preference", "fragrance-free products"],
    ],
  ],
  [
    "Please avoid strong pressure and scented oils.",
    [
      ["avoid", "strong pressure"],
      ["avoid", "scented oils"],
    ],
  ],
  [
    "I like a quiet room and a gentle massage.",
    [
      ["preference", "quiet room"],
      ["preference", "gentle massage"],
    ],
  ],
  ["Good experience.", []],
  ["I liked the massage, but the room was noisy.", []],
  [
    "Please use warm towels, avoid strong fragrances and ask before changing the pressure.",
    [
      ["preference", "warm towels"],
      ["avoid", "strong fragrances"],
      ["preference", "ask before changing the pressure"],
    ],
  ],
  [
    "I prefer a short haircut with no styling products.",
    [
      ["preference", "short haircut"],
      ["avoid", "styling products"],
    ],
  ],
]);

/** The scripted model's answer, in the exact JSON shape the live model must return. */
export function scriptedAnswer(message: string, category: ServiceCategory): unknown {
  const items = SCRIPTED_ANSWERS.get(message.trim()) ?? [];
  return {
    category,
    isComplaint: false,
    complaintQuote: "",
    preferences: items.map(([kind, quote]) => ({ kind, quote })),
  };
}

/** A model call that fails the way the AI Gateway can (outage, timeout, no key). */
export function failingModel(failure: AiFailureReason, retryable: boolean): ModelCallOutcome {
  return { ok: false, failure, retryable };
}
