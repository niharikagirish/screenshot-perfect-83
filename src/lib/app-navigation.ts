/**
 * Top-level screens of the Preference Card prototype. Every screen lives in the home
 * route (`/`); the current one is kept in a validated `view` search parameter so that
 * the browser's back button moves between screens.
 *
 * Only screens that are actually built are listed. An unknown or invalid value falls
 * back to Home: the URL is never trusted to open a screen that does not exist.
 */
export const APP_VIEWS = ["home", "cards", "storage"] as const;

export type AppView = (typeof APP_VIEWS)[number];

/** The validated search parameters of the home route. Home is the absence of `view`. */
export interface HomeSearch {
  view?: Exclude<AppView, "home">;
}

function isAppView(value: unknown): value is AppView {
  return typeof value === "string" && APP_VIEWS.some((view) => view === value);
}

/**
 * Validates raw search parameters. Anything other than a known, non-home view is
 * dropped, which shows Home. Unknown extra parameters are discarded.
 */
export function parseHomeSearch(raw: Record<string, unknown>): HomeSearch {
  const view = raw["view"];
  if (!isAppView(view) || view === "home") return {};
  return { view };
}

/** The screen to show for validated search parameters. */
export function viewFromSearch(search: HomeSearch): AppView {
  return search.view ?? "home";
}

/** Search parameters that open a screen. */
export function searchForView(view: AppView): HomeSearch {
  return view === "home" ? {} : { view };
}

/**
 * Where a screen's in-app back button goes. In-app back always moves up one level,
 * so a screen opened from a shared link never sends the customer out of the app.
 */
export function parentView(view: AppView): AppView | null {
  switch (view) {
    case "home":
      return null;
    case "cards":
    case "storage":
      return "home";
  }
}
