import { describe, expect, it } from "vitest";

import {
  APP_VIEWS,
  parentScreen,
  parseHomeSearch,
  screenFromSearch,
  searchForScreen,
  viewFromSearch,
  type Screen,
} from "@/lib/app-navigation";

describe("Top-level screen navigation", () => {
  it("shows Home when there is no view parameter", () => {
    expect(viewFromSearch(parseHomeSearch({}))).toBe("home");
  });

  it("opens every screen from its view parameter", () => {
    for (const view of APP_VIEWS) {
      expect(viewFromSearch(parseHomeSearch({ view }))).toBe(view);
    }
  });

  it.each([
    ["an unknown screen", "admin"],
    ["a different letter case", "Cards"],
    ["a number", 3],
    ["an array", ["cards"]],
    ["an object", { view: "cards" }],
    ["null", null],
    ["an empty string", ""],
  ])("falls back to Home for %s", (_label, value) => {
    expect(parseHomeSearch({ view: value })).toEqual({});
  });

  it("keeps Home out of the URL and drops unknown parameters", () => {
    expect(parseHomeSearch({ view: "home" })).toEqual({});
    expect(parseHomeSearch({ view: "cards", draft: "x", token: "y" })).toEqual({ view: "cards" });
  });

  it("keeps a parameter only on the screen that uses it, and only when valid", () => {
    expect(parseHomeSearch({ view: "booking", booking: "booking-spa" })).toEqual({
      view: "booking",
      booking: "booking-spa",
    });
    expect(parseHomeSearch({ view: "booking", booking: "booking-unknown" })).toEqual({
      view: "booking",
    });
    expect(parseHomeSearch({ view: "cards", booking: "booking-spa" })).toEqual({ view: "cards" });
    expect(parseHomeSearch({ view: "describe", category: "Spa" })).toEqual({
      view: "describe",
      category: "Spa",
    });
    expect(parseHomeSearch({ view: "describe", category: "Car wash" })).toEqual({
      view: "describe",
    });
    expect(parseHomeSearch({ view: "saved", card: "card-1" })).toEqual({
      view: "saved",
      card: "card-1",
    });
    expect(parseHomeSearch({ view: "saved", card: "<script>" })).toEqual({ view: "saved" });
    expect(parseHomeSearch({ view: "matches", card: 7 })).toEqual({ view: "matches" });
  });

  it("keeps a professional only on the professional screen, and only when known", () => {
    expect(parseHomeSearch({ view: "professional", pro: "priya" })).toEqual({
      view: "professional",
      pro: "priya",
    });
    expect(parseHomeSearch({ view: "professional", pro: "pro-unknown" })).toEqual({
      view: "professional",
    });
    expect(parseHomeSearch({ view: "cards", pro: "priya" })).toEqual({ view: "cards" });
  });

  it("round-trips screens through their search parameters", () => {
    const screens: Screen[] = [
      { view: "home" },
      { view: "cards" },
      { view: "describe", category: "Kitchen cleaning", bookingId: null, professionalId: null },
      { view: "describe", category: "Spa", bookingId: "booking-spa", professionalId: null },
      {
        view: "describe",
        category: "Men's grooming",
        bookingId: "booking-grooming",
        professionalId: "rahul",
      },
      { view: "booking", bookingId: "booking-kitchen" },
      { view: "worked", bookingId: "booking-spa" },
      { view: "book-again", bookingId: null, availability: null },
      { view: "book-again", bookingId: "booking-spa", availability: "available" },
      { view: "book-again", bookingId: "booking-spa", availability: "unavailable" },
      { view: "saved", cardId: "card-1", bookingId: null, professionalId: null },
      { view: "saved", cardId: "card-1", bookingId: "booking-bathroom", professionalId: "sunita" },
      { view: "wait", bookingId: "booking-spa" },
      { view: "card", cardId: "card-1", bookingId: "booking-spa" },
      { view: "matches", cardId: "card-1", bookingId: "booking-spa", professionalId: null },
      { view: "matches", cardId: "card-1", bookingId: "booking-spa", professionalId: "priya" },
      { view: "professionals" },
      { view: "professional", professionalId: "priya" },
    ];
    for (const screen of screens) {
      expect(screenFromSearch(parseHomeSearch({ ...searchForScreen(screen) }))).toEqual(screen);
    }
  });

  it("sends in-app back one level up, never out of the app", () => {
    expect(parentScreen({ view: "home" }, null)).toBeNull();
    expect(parentScreen({ view: "cards" }, null)).toEqual({ view: "home" });
    expect(parentScreen({ view: "booking", bookingId: "booking-spa" }, null)).toEqual({
      view: "home",
    });
    // After 4–5 stars the customer goes straight to capture, so Back returns to the rating.
    expect(parentScreen({ view: "worked", bookingId: "booking-spa" }, null)).toEqual({
      view: "booking",
      bookingId: "booking-spa",
    });
    expect(parentScreen({ view: "book-again", bookingId: "booking-spa" }, null)).toEqual({
      view: "book-again",
      bookingId: null,
    });
    expect(parentScreen({ view: "book-again", bookingId: null }, null)).toEqual({ view: "home" });
    expect(parentScreen({ view: "result" }, { view: "describe", category: null })).toEqual({
      view: "describe",
      category: null,
    });
    expect(parentScreen({ view: "result" }, null)).toEqual({ view: "home" });
    // The card preview goes back to where the words were written.
    expect(parentScreen({ view: "confirm" }, null)).toEqual({ view: "home" });
    expect(parentScreen({ view: "confirm" }, { view: "worked", bookingId: "booking-spa" })).toEqual(
      { view: "worked", bookingId: "booking-spa" },
    );
    expect(parentScreen({ view: "saved", cardId: "x" }, null)).toEqual({ view: "cards" });
    // Your options goes back to where the customer came from.
    expect(parentScreen({ view: "matches", cardId: "x", bookingId: "booking-spa" }, null)).toEqual({
      view: "book-again",
      bookingId: "booking-spa",
    });
    expect(
      parentScreen(
        { view: "matches", cardId: "x", bookingId: "booking-spa", professionalId: "priya" },
        null,
      ),
    ).toEqual({ view: "professional", professionalId: "priya" });
    expect(parentScreen({ view: "matches", cardId: "x" }, null)).toEqual({
      view: "card",
      cardId: "x",
      bookingId: null,
    });
    expect(
      parentScreen(
        {
          view: "describe",
          category: "Men's grooming",
          bookingId: "booking-grooming",
          professionalId: "rahul",
        },
        null,
      ),
    ).toEqual({ view: "professionals" });
    expect(parentScreen({ view: "wait", bookingId: "booking-spa" }, null)).toEqual({
      view: "book-again",
      bookingId: "booking-spa",
    });
    expect(parentScreen({ view: "professional", professionalId: "priya" }, null)).toEqual({
      view: "professionals",
    });
  });
});
