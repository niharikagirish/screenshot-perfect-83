import type { ServiceCategory } from "@/data/sample";

/**
 * Optional example phrases shown under the capture text box. Tapping one only fills the
 * box: the customer can change it, and it is sent to the AI like any other words. Nothing
 * here is a prepared answer, and no card is ever built from these phrases without the AI.
 */
export const EXAMPLE_PHRASES: Readonly<Record<ServiceCategory, readonly string[]>> = {
  Spa: [
    "Medium pressure, fragrance-free oil, feet first and the Swedish technique.",
    "Avoid scented products. A hot towel at the end, please.",
  ],
  "Men's grooming": ["A low fade, a sharp beard line and no hair products."],
  "Women's salon": ["Soft waves, light make-up and unscented products."],
  "Bathroom cleaning": [
    "Clean bathroom surfaces thoroughly.",
    "Avoid strongly scented cleaning products.",
  ],
  "Kitchen cleaning": ["Clean inside the fridge, degrease the chimney and use mild products."],
  "Regular home cleaning": ["Start with the bedrooms, then dust the shelves and mop gently."],
};

/** The example phrases for a service, in display order. */
export function examplesFor(category: ServiceCategory): readonly string[] {
  return EXAMPLE_PHRASES[category];
}
