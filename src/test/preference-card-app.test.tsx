import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { FOOTER_DISCLAIMER } from "@/components/preference-card/app-shell";
import { PreferenceCardApp } from "@/components/preference-card/preference-card-app";
import { parseHomeSearch, viewFromSearch } from "@/lib/app-navigation";
import { STORAGE_KEY } from "@/lib/preference-storage";

// A test router with the same `/` route, search validation and screen component as the
// app, without the HTML document shell (jsdom cannot render <html> inside a container).
function renderApp(url = "/") {
  const rootRoute = createRootRoute({ component: Outlet });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    validateSearch: parseHomeSearch,
    component: function TestIndex() {
      const search = indexRoute.useSearch();
      return <PreferenceCardApp view={viewFromSearch(search)} />;
    },
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe("Preference Card app", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("shows Home with the prototype notice and the exact footer disclaimer", async () => {
    renderApp();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Tell us once how you like it done." }),
    ).toBeInTheDocument();
    expect(screen.getByRole("note", { name: "Prototype notice" })).toHaveTextContent(
      "Concept prototype",
    );
    expect(screen.getByText(FOOTER_DISCLAIMER)).toBeInTheDocument();
    expect(FOOTER_DISCLAIMER).toBe(
      "Student concept prototype for an Urban Company preference-card experience. Not affiliated with or endorsed by Urban Company. Synthetic data only.",
    );
  });

  it("lists unbuilt scenarios as text only, never as buttons or links", async () => {
    renderApp();
    const scenarios = await screen.findByRole("region", { name: "Ways to try it" });
    expect(within(scenarios).queryAllByRole("button")).toHaveLength(0);
    expect(within(scenarios).queryAllByRole("link")).toHaveLength(0);
    expect(within(scenarios).getAllByText("Coming soon")).toHaveLength(3);
  });

  it("summarises the saved sample card once storage has loaded", async () => {
    renderApp();
    expect(await screen.findByText("1 card saved")).toBeInTheDocument();
  });

  it("falls back to Home for an invalid view", async () => {
    renderApp("/?view=review");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Tell us once how you like it done." }),
    ).toBeInTheDocument();
  });

  it("opens Your cards, shows every quote, and moves focus to the new heading", async () => {
    const router = renderApp();
    fireEvent.click(await screen.findByRole("link", { name: "View your cards" }));

    const heading = await screen.findByRole("heading", { level: 1, name: "Your preference cards" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(router.state.location.search).toEqual({ view: "cards" });

    const card = screen.getByRole("article", { name: "Spa" });
    expect(within(card).getByText("Sample card")).toBeInTheDocument();
    for (const quote of ["medium pressure", "fragrance-free oil", "feet first", "Swedish"]) {
      expect(within(card).getByText(quote)).toBeInTheDocument();
    }
    expect(within(card).getByText("Linked to Priya (optional)")).toBeInTheDocument();
  });

  it("returns Home with the browser back button and with the in-app back link", async () => {
    const router = renderApp();
    fireEvent.click(await screen.findByRole("link", { name: "View your cards" }));
    await screen.findByRole("heading", { level: 1, name: "Your preference cards" });

    act(() => router.history.back());
    expect(
      await screen.findByRole("heading", { level: 1, name: "Tell us once how you like it done." }),
    ).toBeInTheDocument();

    act(() => router.history.forward());
    await screen.findByRole("heading", { level: 1, name: "Your preference cards" });
    fireEvent.click(screen.getByRole("link", { name: "Back to Home" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Tell us once how you like it done." }),
    ).toBeInTheDocument();
  });

  it("shows an empty state when the customer has no cards", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, cards: [] }));
    renderApp("/?view=cards");
    expect(await screen.findByText("No cards yet")).toBeInTheDocument();
  });

  it("warns about unreadable storage and recovers only after confirmation", async () => {
    window.localStorage.setItem(STORAGE_KEY, "{broken");
    renderApp();

    expect(await screen.findByText("We couldn't read your saved cards")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "See your options" }));
    await screen.findByRole("heading", { level: 1, name: "We couldn't read your saved cards" });

    fireEvent.click(screen.getByRole("button", { name: "Back up and start fresh" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("{broken");

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("{broken");

    fireEvent.click(screen.getByRole("button", { name: "Back up and start fresh" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Back up and start fresh",
      }),
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "You're starting fresh" }),
    ).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "")).toEqual({
      version: 2,
      cards: [],
    });
  });

  it("moves focus to the new heading and announces the outcome after a confirmed reset", async () => {
    window.localStorage.setItem(STORAGE_KEY, "{broken");
    renderApp("/?view=storage");

    await screen.findByRole("heading", { level: 1, name: "We couldn't read your saved cards" });
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();

    fireEvent.click(await screen.findByRole("button", { name: "Back up and start fresh" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Back up and start fresh",
      }),
    );

    const heading = await screen.findByRole("heading", { level: 1, name: "You're starting fresh" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(status).toHaveTextContent("Your old data was backed up");
    expect(screen.getByRole("status")).toBe(status);
  });

  it("cancels the reset when another tab saved valid cards while the dialog was open", async () => {
    window.localStorage.setItem(STORAGE_KEY, "{broken");
    renderApp("/?view=storage");

    fireEvent.click(await screen.findByRole("button", { name: "Back up and start fresh" }));
    const dialog = await screen.findByRole("alertdialog");

    // The confirmed race: valid cards arrive from another tab before this tab hears about it.
    const valid = JSON.stringify({ version: 2, cards: [] });
    window.localStorage.setItem(STORAGE_KEY, valid);
    const keysBefore = Object.keys(window.localStorage).sort();

    fireEvent.click(within(dialog).getByRole("button", { name: "Back up and start fresh" }));

    const heading = await screen.findByRole("heading", {
      level: 1,
      name: "Your saved data is readable again",
    });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText(/nothing was backed up or cleared/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your saved data is readable again. No reset was needed.",
    );
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(valid);
    expect(Object.keys(window.localStorage).sort()).toEqual(keysBefore);
  });

  it("explains when this browser does not allow storage", async () => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error("blocked");
    };
    try {
      renderApp("/?view=storage");
      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Saving isn't available in this browser",
        }),
      ).toBeInTheDocument();
    } finally {
      Storage.prototype.getItem = original;
    }
  });
});
