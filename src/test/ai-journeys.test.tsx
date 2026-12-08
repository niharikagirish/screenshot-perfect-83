import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { examplesFor } from "@/data/example-phrases";
import type { ExtractionResult } from "@/lib/extraction-contract";
import { STORAGE_KEY, loadPreferenceCards } from "@/lib/preference-storage";

import { PRIYA_CARD } from "./fixtures";
import { aiExtract, renderApp } from "./render-app";

// SCRIPTED model (no network): each test supplies the model's answer, and every rule
// around it runs for real: local complaint rules first, then the model, then schema
// validation, exact-quote grounding, negation checks, safety and labels. These tests do
// not show what the live model answers.
vi.mock("@/lib/extract-preferences.functions", () => ({ extractPreferences: vi.fn() }));

const SAVED_TEXT = "Preference Card saved";
const NEEDS_DETAIL =
  "Tell us a little more. What should the next professional do the same way, or avoid?";
const RETRY_TEXT =
  "We couldn't build your card just now. Your words are still here. Please try again.";

type ModelItem = { kind: "preference" | "avoid" | "timing" | "frequency"; quote: string };

function answer(preferences: ModelItem[], complaintQuote = "") {
  return { category: "Spa", isComplaint: complaintQuote !== "", complaintQuote, preferences };
}

function storedCards() {
  const result = loadPreferenceCards();
  if (result.status !== "ready") throw new Error(`storage is ${result.status}`);
  return result.cards;
}

function emptyStorage() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, cards: [] }));
}

async function heading(name: string | RegExp) {
  return screen.findByRole("heading", { level: 1, name });
}

function chipsOf(title: string): string[] {
  const card = screen.getByRole("article", { name: title });
  return within(within(card).getByRole("list", { name: "Preferences" }))
    .getAllByRole("listitem")
    .map((chip) => chip.textContent ?? "");
}

/** Entry A with the scripted model: rate 5 stars, type the words, build. */
async function captureWith(words: string, model: (message: string) => unknown, stars = 5) {
  const callModel = vi.fn(model);
  const extract = vi.fn((request: { data: unknown }): Promise<ExtractionResult> =>
    aiExtract(callModel)(request),
  );
  renderApp("/?view=booking&booking=booking-spa", extract);
  await heading("How was your visit?");
  fireEvent.click(screen.getByRole("radio", { name: `${stars} out of 5 stars` }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  if (stars <= 3) return { callModel, extract };
  await heading("What did you like about Priya?");
  fireEvent.change(screen.getByRole("textbox"), { target: { value: words } });
  fireEvent.click(screen.getByRole("button", { name: "Build my card" }));
  return { callModel, extract };
}

describe("Scripted model: any words go to the model", () => {
  beforeEach(() => emptyStorage());
  afterEach(() => window.localStorage.clear());

  it("turns positive feedback into a grounded card of the customer's own words", async () => {
    const words =
      "I liked the gentle pressure, fragrance-free oil and that she started with my feet.";
    const { callModel } = await captureWith(words, () =>
      answer([
        { kind: "preference", quote: "gentle pressure" },
        { kind: "preference", quote: "fragrance-free oil" },
        { kind: "preference", quote: "started with my feet" },
      ]),
    );
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(callModel).toHaveBeenCalledWith(words, "Spa");
    expect(chipsOf("Your spa preferences")).toEqual([
      "Gentle pressure",
      "Fragrance-free oil",
      "Started with my feet",
    ]);
    // Real AI output is not labelled as a sample.
    expect(screen.queryByText(/sample card/i)).toBeNull();
    expect(storedCards()).toHaveLength(1);
  });

  it("turns a negative preference into an avoid instruction, not a complaint", async () => {
    await captureWith("I don't like strong pressure. Please use gentle pressure.", () =>
      answer([
        { kind: "avoid", quote: "strong pressure" },
        { kind: "preference", quote: "gentle pressure" },
      ]),
    );
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(chipsOf("Your spa preferences")).toEqual(["Avoid strong pressure", "Gentle pressure"]);
    const [card] = storedCards();
    expect(card?.preferences.map((item) => item.avoid === true)).toEqual([true, false]);
  });

  it("records 'Avoid scented products.' without routing to safety", async () => {
    await captureWith("Avoid scented products.", () =>
      answer([{ kind: "avoid", quote: "scented products" }]),
    );
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(chipsOf("Your spa preferences")).toEqual(["Avoid scented products"]);
  });

  it("asks for more detail when kind words hold nothing actionable, without safety", async () => {
    const { callModel } = await captureWith(
      "She was calm and kind, and the room was nice and quiet.",
      () => answer([]),
    );
    expect(await screen.findByText(NEEDS_DETAIL)).toBeInTheDocument();
    await heading("What did you like about Priya?");
    // The word "quiet" did not trigger the local complaint rules: the model was asked.
    expect(callModel).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Sorry the visit wasn't right.")).toBeNull();
    expect(storedCards()).toHaveLength(0);
  });

  it("asks for more detail for 'Good experience.' and invents nothing", async () => {
    // Even if a model made a preference up, words the customer didn't write are dropped.
    await captureWith("Good experience.", () =>
      answer([{ kind: "preference", quote: "deep tissue" }]),
    );
    expect(await screen.findByText(NEEDS_DETAIL)).toBeInTheDocument();
    await heading("What did you like about Priya?");
    expect(screen.queryByRole("article")).toBeNull();
    expect(storedCards()).toHaveLength(0);
  });

  it("never turns something the customer asked for into an avoid instruction", async () => {
    await captureWith("I like gentle pressure and feet first.", () =>
      answer([
        { kind: "avoid", quote: "gentle pressure" },
        { kind: "preference", quote: "feet first" },
      ]),
    );
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(chipsOf("Your spa preferences")).toEqual(["Feet first"]);
  });

  it("routes a genuine complaint to safety before the model is asked", async () => {
    const { callModel } = await captureWith(
      "The professional arrived late and damaged my sofa.",
      () => answer([{ kind: "preference", quote: "sofa" }]),
    );
    await heading("Sorry the visit wasn't right.");
    expect(callModel).not.toHaveBeenCalled();
    expect(storedCards()).toHaveLength(0);
  });

  it("routes a complaint the model finds to safety, saving nothing", async () => {
    await captureWith("Medium pressure was fine but she was unpleasant to me.", () =>
      answer([{ kind: "preference", quote: "Medium pressure" }], "she was unpleasant to me"),
    );
    await heading("Sorry the visit wasn't right.");
    expect(screen.queryByRole("article")).toBeNull();
    expect(storedCards()).toHaveLength(0);
  });

  it("never asks the model after a low rating", async () => {
    const { extract } = await captureWith("", () => answer([]), 2);
    await heading("Sorry the visit wasn't right.");
    expect(extract).not.toHaveBeenCalled();
  });

  it("shows a short error and saves nothing when the AI answer is invalid", async () => {
    await captureWith("Medium pressure please.", () => ({ nonsense: true }));
    expect(await screen.findByText(RETRY_TEXT)).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("Medium pressure please.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(storedCards()).toHaveLength(0);
  });

  it("sends a tapped example to the AI like any other words", async () => {
    const example = examplesFor("Spa")[0] ?? "";
    const callModel = vi.fn(() => answer([{ kind: "preference", quote: "Medium pressure" }]));
    renderApp("/?view=booking&booking=booking-spa", aiExtract(callModel));
    await heading("How was your visit?");
    fireEvent.click(screen.getByRole("radio", { name: "5 out of 5 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await heading("What did you like about Priya?");
    fireEvent.click(screen.getByRole("button", { name: `Use the example: ${example}` }));
    fireEvent.click(screen.getByRole("button", { name: "Build my card" }));
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(callModel).toHaveBeenCalledWith(example, "Spa");
    // The scripted answer for the tapped example, not a prepared card.
    expect(chipsOf("Your spa preferences")).toEqual(["Medium pressure"]);
  });

  it("replaces the preferences on Priya's existing card with the new feedback", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, cards: [PRIYA_CARD] }));
    await captureWith("Please bring a hot towel for the end.", () =>
      answer([{ kind: "preference", quote: "hot towel for the end" }]),
    );
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    const [card] = storedCards();
    expect(card?.id).toBe(PRIYA_CARD.id);
    expect(card?.preferredProfessional).toEqual({ id: "priya", name: "Priya" });
    expect(card?.category).toBe("Spa");
    expect(card?.preferences.map((item) => item.label)).toEqual(["Hot towel for the end"]);
  });
});
