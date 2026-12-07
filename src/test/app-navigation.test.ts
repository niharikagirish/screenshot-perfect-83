import { describe, expect, it } from "vitest";

import {
  APP_VIEWS,
  parentView,
  parseHomeSearch,
  searchForView,
  viewFromSearch,
} from "@/lib/app-navigation";

describe("Top-level screen navigation", () => {
  it("shows Home when there is no view parameter", () => {
    expect(viewFromSearch(parseHomeSearch({}))).toBe("home");
  });

  it("opens each built screen from its view parameter", () => {
    expect(viewFromSearch(parseHomeSearch({ view: "cards" }))).toBe("cards");
    expect(viewFromSearch(parseHomeSearch({ view: "storage" }))).toBe("storage");
  });

  it.each([
    ["an unknown screen", "admin"],
    ["a screen that is not built yet", "review"],
    ["a different letter case", "Cards"],
    ["a number", 3],
    ["an array", ["cards"]],
    ["an object", { view: "cards" }],
    ["null", null],
    ["an empty string", ""],
  ])("falls back to Home for %s", (_label, value) => {
    expect(parseHomeSearch({ view: value })).toEqual({});
    expect(viewFromSearch(parseHomeSearch({ view: value }))).toBe("home");
  });

  it("keeps Home out of the URL and drops unknown parameters", () => {
    expect(parseHomeSearch({ view: "home" })).toEqual({});
    expect(parseHomeSearch({ view: "cards", draft: "x", token: "y" })).toEqual({ view: "cards" });
  });

  it("round-trips every screen through its search parameters", () => {
    for (const view of APP_VIEWS) {
      expect(viewFromSearch(parseHomeSearch({ ...searchForView(view) }))).toBe(view);
    }
  });

  it("sends in-app back one level up, never out of the app", () => {
    expect(parentView("home")).toBeNull();
    expect(parentView("cards")).toBe("home");
    expect(parentView("storage")).toBe("home");
  });
});
