import { createFileRoute } from "@tanstack/react-router";

import { PreferenceCardApp } from "@/components/preference-card/preference-card-app";
import { parseHomeSearch, screenFromSearch } from "@/lib/app-navigation";

// Every Preference Card screen lives in this route (see AGENTS.md); the current screen is
// a validated `view` search parameter. The home route ships no og:image, so serve-time
// hosting can inject the project's social preview.
export const Route = createFileRoute("/")({
  validateSearch: parseHomeSearch,
  head: () => ({
    meta: [
      { title: "Preference Card – Concept Prototype" },
      {
        name: "description",
        content:
          "Student concept prototype: a Preference Card that remembers how you like a home service done, in your own words. Synthetic data only.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const search = Route.useSearch();
  return <PreferenceCardApp screen={screenFromSearch(search)} />;
}
