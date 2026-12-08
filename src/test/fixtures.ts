import type { PreferenceCard } from "@/data/sample";

/**
 * A saved Spa card for Priya, as a customer might have after Entry A. The demo starts
 * without it (Priya has no card), so tests that are about an existing card store it first.
 */
export const PRIYA_CARD: PreferenceCard = {
  id: "sample-priya-card",
  category: "Spa",
  preferences: [
    { id: "sample-priya-1", label: "Medium pressure", quote: "medium pressure", source: "ai" },
    {
      id: "sample-priya-2",
      label: "Fragrance-free oil",
      quote: "fragrance-free oil",
      source: "ai",
    },
    { id: "sample-priya-3", label: "Feet first", quote: "feet first", source: "ai" },
    { id: "sample-priya-4", label: "Swedish technique", quote: "Swedish", source: "ai" },
  ],
  timing: null,
  frequency: null,
  preferredProfessional: { id: "priya", name: "Priya" },
};
