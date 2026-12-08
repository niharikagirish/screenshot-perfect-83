import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";

import { PreferenceCardApp } from "@/components/preference-card/preference-card-app";
import type { ServiceCategory } from "@/data/sample";
import { parseHomeSearch, screenFromSearch } from "@/lib/app-navigation";
import type { ExtractionResult } from "@/lib/extraction-contract";
import { runExtraction, type ExtractionDeps } from "@/lib/extract-preferences";

import { scriptedAnswer } from "./scripted-model";

/**
 * The real extraction rules with a scripted model instead of the AI Gateway: `answer`
 * returns what the model would say for a message and service (or throws to simulate an
 * outage). Every rule after the model (validation, grounding, safety, labels) runs for
 * real. A scripted model is a test fixture, never evidence of what the live model does.
 */
export function aiExtract(answer: (message: string, category: ServiceCategory) => unknown) {
  return modelExtract(async (request) => ({
    ok: true,
    output: answer(request.message, request.categoryHint),
  }));
}

/** The real extraction rules with any scripted model call, including failures. */
export function modelExtract(callModel: ExtractionDeps["callModel"]) {
  return (request: { data: unknown }): Promise<ExtractionResult> =>
    runExtraction(request.data, { callModel });
}

/** The default for journey tests: the scripted answers in scripted-model.ts. */
export const scriptedExtract = aiExtract(scriptedAnswer);

/**
 * A test router with the same `/` route, search validation and screen component as the
 * app, without the HTML document shell (jsdom cannot render <html> inside a container).
 * Test files must mock the extraction server-function module.
 */
export function renderApp(
  url = "/",
  extract: (request: { data: unknown }) => Promise<ExtractionResult> = scriptedExtract,
) {
  const rootRoute = createRootRoute({ component: Outlet });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    validateSearch: parseHomeSearch,
    component: function TestIndex() {
      const search = indexRoute.useSearch();
      return <PreferenceCardApp screen={screenFromSearch(search)} extract={extract} />;
    },
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}
