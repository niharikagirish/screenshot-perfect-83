import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FOOTER_DISCLAIMER } from "@/components/preference-card/app-shell";
import { Route } from "@/routes/index";
import { parseHomeSearch } from "@/lib/app-navigation";
import { STORAGE_KEY } from "@/lib/preference-storage";

import { renderApp } from "./render-app";

vi.mock("@/lib/extract-preferences.functions", () => ({ extractPreferences: vi.fn() }));

describe("Preference Card app", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("shows Home with the one-line prototype disclaimer", async () => {
    renderApp();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Preference Card" }),
    ).toBeInTheDocument();
    expect(screen.getByText(FOOTER_DISCLAIMER)).toBeInTheDocument();
    expect(FOOTER_DISCLAIMER).toBe("Concept prototype · Not affiliated with UC");
  });

  it("uses the same search validation as the real home route", () => {
    expect(Route.options.validateSearch).toBe(parseHomeSearch);
  });

  it("opens all three journeys from Home as real links", async () => {
    renderApp();
    const journeys = await screen.findByRole("navigation", { name: "Ways to start" });
    const links = within(journeys).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("aria-label"))).toEqual([
      "Explore journey: Entry A, After service completion",
      "Explore journey: Entry B, Book again",
      "Explore journey: Entry C, Your professionals",
    ]);
    // Each tile's purple action reads "Explore journey"; only Entry C is a proposed feature.
    for (const link of links) expect(link).toHaveTextContent("Explore journey");
    expect(screen.getByText("Tell us how you like it done.")).toBeVisible();
    expect(
      screen.getByText(
        "These entry points represent different moments in the Urban Company app. They are brought together to make each journey easy to explore.",
      ),
    ).toBeVisible();
    const proposed = within(journeys).getAllByText("Proposed feature");
    expect(proposed).toHaveLength(1);
    expect(proposed[0]?.closest("li")).toHaveTextContent("Your professionals");
    expect(within(journeys).queryByText("Coming soon")).toBeNull();
  });

  it("keeps Home to the three choices, without status labels", async () => {
    renderApp();
    await screen.findByRole("navigation", { name: "Ways to start" });
    expect(screen.queryByText("1 card saved")).toBeNull();
    expect(screen.queryByText(/How it works/)).toBeNull();
  });

  it("falls back to Home for an unknown view", async () => {
    renderApp("/?view=unknown");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Preference Card" }),
    ).toBeInTheDocument();
  });

  it("opens a journey, moves focus to the new heading, and shows the card simply", async () => {
    const router = renderApp();
    fireEvent.click(await screen.findByRole("link", { name: /Your professionals/ }));
    const heading = await screen.findByRole("heading", { level: 1, name: "Your professionals" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(router.state.location.search).toEqual({ view: "professionals" });

    fireEvent.click(await screen.findByRole("link", { name: /Rahul · Men's grooming/ }));
    const card = await screen.findByRole("article", { name: "Your men's grooming preferences" });
    const chips = within(card).getByRole("list", { name: "Preferences" });
    for (const label of ["Skin fade", "Beard line-up", "Quick service", "Detailed finish"]) {
      expect(within(chips).getByText(label)).toBeInTheDocument();
    }
    expect(within(card).getByText(/Preferred professional:/)).toHaveTextContent("Rahul");
    // Source quotes stay in the data but aren't shown.
    expect(within(card).queryByText("Where these came from")).toBeNull();
  });

  it("returns Home with the browser back button and with the in-app back link", async () => {
    const router = renderApp();
    fireEvent.click(await screen.findByRole("link", { name: /Book again/ }));
    await screen.findByRole("heading", { level: 1, name: "Book again" });

    act(() => router.history.back());
    expect(
      await screen.findByRole("heading", { level: 1, name: "Preference Card" }),
    ).toBeInTheDocument();

    act(() => router.history.forward());
    await screen.findByRole("heading", { level: 1, name: "Book again" });
    fireEvent.click(screen.getByRole("link", { name: "Back to Home" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Preference Card" }),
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
