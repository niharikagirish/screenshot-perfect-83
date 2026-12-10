import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { examplesFor } from "@/data/example-phrases";
import { INITIAL_PREFERENCE_CARDS, type PreferenceCard } from "@/data/sample";
import {
  CARD_PROMPT_OPT_OUT_KEY,
  clearCardPromptOptOut,
  isCardPromptOptedOut,
  optOutOfCardPrompt,
} from "@/lib/card-prompt-opt-out";
import { STORAGE_KEY, loadPreferenceCards } from "@/lib/preference-storage";

import { PRIYA_CARD } from "./fixtures";
import { modelExtract, renderApp, scriptedExtract } from "./render-app";
import { failingModel, scriptedAnswer } from "./scripted-model";

// These journeys use a SCRIPTED model (src/test/scripted-model.ts) in place of the live
// AI Gateway; every rule after the model runs for real. They are not live-AI evidence.
vi.mock("@/lib/extract-preferences.functions", () => ({ extractPreferences: vi.fn() }));

const HOME = "Preference Card";
/** A moment given as Asia/Kolkata wall-clock time (UTC+5:30) on a December 2026 day. */
function kolkata(day: number, hours: number, minutes = 0): Date {
  return new Date(Date.UTC(2026, 11, day, hours, minutes) - 330 * 60_000);
}
/**
 * The journeys run at a fixed moment, Wednesday 9 December 2026, 8:00 AM in Kolkata, so the
 * sample slots (generated from now, shown in Kolkata time) are predictable.
 */
const NOW = kolkata(9, 8);
const RAHUL_CARD: PreferenceCard = {
  id: "card-rahul",
  category: "Men's grooming",
  preferences: [
    { id: "r1", label: "Sharp beard line", quote: "", source: "customer" },
    { id: "r2", label: "Avoid hair gel", quote: "", source: "customer", avoid: true },
  ],
  timing: null,
  frequency: null,
  preferredProfessional: { id: "rahul", name: "Rahul" },
};
const SUNITA_CARD: PreferenceCard = {
  id: "card-sunita",
  category: "Bathroom cleaning",
  preferences: [{ id: "s1", label: "Dry the floor after", quote: "", source: "customer" }],
  timing: null,
  frequency: null,
  preferredProfessional: { id: "sunita", name: "Sunita" },
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});
const CAPTURE_HEADING = "What did you like about Priya?";
/** Book again's "Find someone like Priya" without a card asks about the visit. */
const FIND_SIMILAR_HEADING = "What did you like about your experience with Priya?";
const REVIEW_HEADING = "Review your Preference Card";
const SAVED_TEXT = "Preference Card saved";
/** Entry A's follow-up for words with nothing to save. */
const NEEDS_DETAIL = "Tell us a little more.";
const RETRY_TEXT =
  "We couldn't build your card just now. Your words are still here. Please try again.";
const [SPA_EXAMPLE = "", SPA_AVOID_EXAMPLE = ""] = examplesFor("Spa");
const FREE_TEXT = "I prefer medium pressure and fragrance-free products.";
const COMPLAINT = "The professional arrived late and damaged my sofa.";

function storedCards() {
  const result = loadPreferenceCards();
  if (result.status !== "ready") throw new Error(`storage is ${result.status}`);
  return result.cards;
}

function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`no item at ${index}`);
  return item;
}

/** A fresh render, as after a refresh: storage is kept, memory is not. */
function renderAgain(url: string) {
  document.body.innerHTML = "";
  return renderApp(url);
}

function storeCards(cards: readonly PreferenceCard[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, cards }));
}

function emptyStorage() {
  storeCards([]);
}

async function heading(name: string | RegExp) {
  return screen.findByRole("heading", { level: 1, name });
}

/** The chips on the card under a heading. */
function chipsOf(title: string): string[] {
  const card = screen.getByRole("article", { name: title });
  return within(within(card).getByRole("list", { name: "Preferences" }))
    .getAllByRole("listitem")
    .map((chip) => chip.textContent ?? "");
}

/** Entry A: choose a rating and continue. */
async function rateAndContinue(stars: number) {
  await heading("How was your visit?");
  fireEvent.click(screen.getByRole("radio", { name: `${stars} out of 5 stars` }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}

/** Entry A: 4–5 stars goes straight to "What did you like about Priya?". */
async function toCapture(stars = 5) {
  await rateAndContinue(stars);
  await heading(CAPTURE_HEADING);
}

/** Book again's find-similar card: review the extracted preferences, then save. */
async function reviewAndSave() {
  await heading(REVIEW_HEADING);
  fireEvent.click(screen.getByRole("button", { name: "Save Preference Card" }));
  await heading(SAVED_TEXT);
}

function buildButton() {
  return screen.getByRole("button", { name: "Build my card" });
}

/** Type into the only text box and build the card. */
function writeAndBuild(words: string) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: words } });
  fireEvent.click(buildButton());
}

/** Tap an example, which fills the text box, and build the card. */
function tapExampleAndBuild(example = SPA_EXAMPLE) {
  fireEvent.click(screen.getByRole("button", { name: `Use the example: ${example}` }));
  fireEvent.click(buildButton());
}

describe("Entry A: after a recent booking", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("shows the service, professional and date, then sends 1–2 stars straight to safety", async () => {
    const extract = vi.fn(scriptedExtract);
    renderApp("/?view=booking&booking=booking-spa", extract);
    await heading("How was your visit?");
    expect(screen.getByText("Swedish massage")).toBeInTheDocument();
    expect(screen.getByText("Yesterday, 8 December · with Priya")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "2 out of 5 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await heading("Sorry the visit wasn't right.");
    expect(screen.getByText("We won't save preferences from this visit.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    // One simple action, and no card, matches or support button.
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Back to home",
    ]);
    expect(screen.queryByRole("article")).toBeNull();
    expect(extract).not.toHaveBeenCalled();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);

    fireEvent.click(screen.getByRole("button", { name: "Back to home" }));
    await heading(HOME);
  });

  it.each([1, 2])("never asks for words after %i stars", async (stars) => {
    const extract = vi.fn(scriptedExtract);
    renderApp("/?view=booking&booking=booking-spa", extract);
    await rateAndContinue(stars);
    await heading("Sorry the visit wasn't right.");
    expect(extract).not.toHaveBeenCalled();
  });

  it.each([1, 2])("shows no Preference Card invitation after %i stars", async (stars) => {
    renderApp("/?view=booking&booking=booking-spa");
    await rateAndContinue(stars);
    await heading("Sorry the visit wasn't right.");
    expect(screen.queryByText(CAPTURE_HEADING)).toBeNull();
    expect(screen.queryByText("Tell us what Priya did well.")).toBeNull();
    expect(screen.queryByRole("link", { name: "Not now" })).toBeNull();
  });

  it.each([3, 4, 5])(
    "after %i stars, invites an optional card, then extracts, saves and shows it",
    async (stars) => {
      emptyStorage();
      const extract = vi.fn(scriptedExtract);
      renderApp("/?view=booking&booking=booking-spa", extract);
      await rateAndContinue(stars);
      await heading(CAPTURE_HEADING);
      expect(screen.getByRole("textbox", { name: "Tell us what Priya did well." })).toBeVisible();
      expect(screen.getByRole("link", { name: "Not now" })).toBeInTheDocument();
      tapExampleAndBuild();
      await heading(SAVED_TEXT);
      expect(extract).toHaveBeenCalledTimes(1);
      expect(extract.mock.calls[0]?.[0]).toMatchObject({ data: { rating: stars } });
      expect(chipsOf("Your spa preferences").length).toBeGreaterThan(0);
      expect(storedCards()).toHaveLength(1);
    },
  );

  it("Not now leaves the invitation without a card", async () => {
    const extract = vi.fn(scriptedExtract);
    renderApp("/?view=booking&booking=booking-spa", extract);
    await toCapture(3);
    fireEvent.click(screen.getByRole("link", { name: "Not now" }));
    await heading(HOME);
    expect(extract).not.toHaveBeenCalled();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it("asks 'Tell us a little more.' in red for 'nice', never the Sorry screen", async () => {
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture(4);
    writeAndBuild("nice");
    const message = await screen.findByText(NEEDS_DETAIL);
    expect(message).toHaveClass("text-destructive");
    await heading(CAPTURE_HEADING);
    const box = screen.getByRole("textbox");
    expect(box).toHaveValue("nice");
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(box).toHaveClass("border-destructive");
    expect(screen.queryByText("Sorry the visit wasn't right.")).toBeNull();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it("still shows the Sorry screen for negative content after 3 stars", async () => {
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture(3);
    writeAndBuild("The professional arrived late and damaged my sofa.");
    await heading("Sorry the visit wasn't right.");
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it("goes rating → capture → saved card, with no Loved step and no preview to confirm", async () => {
    emptyStorage();
    const router = renderApp("/?view=booking&booking=booking-spa");
    await rateAndContinue(5);

    await heading(CAPTURE_HEADING);
    expect(router.state.location.search).toEqual({ view: "worked", booking: "booking-spa" });
    expect(screen.queryByText(/Loved how/)).toBeNull();
    const box = screen.getByRole("textbox", { name: "Tell us what Priya did well." });
    expect(box).toHaveAttribute("placeholder", "Type in your own words");
    // Two optional examples under the box, then one action.
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      `Use the example: ${SPA_EXAMPLE}`,
      `Use the example: ${SPA_AVOID_EXAMPLE}`,
      "Build my card",
      "Don't ask me again",
    ]);
    expect(buildButton()).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: `Use the example: ${SPA_EXAMPLE}` }));
    expect(box).toHaveValue(SPA_EXAMPLE);
    expect(buildButton()).toBeEnabled();
    fireEvent.click(buildButton());

    // A separate confirmation: "Preference Card saved", the card, and one Done button.
    await heading(SAVED_TEXT);
    expect(screen.getByRole("heading", { level: 2, name: "Your spa preferences" })).toBeVisible();
    expect(router.state.location.search).toMatchObject({ view: "saved" });
    expect(chipsOf("Your spa preferences")).toEqual([
      "Medium pressure",
      "Fragrance-free oil",
      "Feet first",
      "Swedish technique",
    ]);
    expect(screen.getByText(/Preferred professional:/)).toHaveTextContent("Priya");
    expect(screen.queryByText(/sample card/i)).toBeNull();
    expect(screen.queryByRole("button", { name: "Save my preferences" })).toBeNull();
    expect(screen.getAllByRole("link").filter((link) => link.textContent === "Done")).toHaveLength(
      1,
    );
    expect(screen.queryByRole("button")).toBeNull();

    const saved = at(storedCards(), 0);
    expect(saved.category).toBe("Spa");
    expect(saved.preferredProfessional).toEqual({ id: "priya", name: "Priya" });
    for (const item of saved.preferences) expect(SPA_EXAMPLE).toContain(item.quote);

    // The saving step is not in the history: browser Back leaves the saved card for the
    // start of the journey (the rating), never a second save.
    router.history.back();
    await heading("How was your visit?");
    expect(storedCards()).toHaveLength(1);
  });

  it("finishes with Done back to Home", async () => {
    emptyStorage();
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture(5);
    writeAndBuild(FREE_TEXT);
    await heading(SAVED_TEXT);
    fireEvent.click(screen.getByRole("link", { name: "Done" }));
    await heading(HOME);
  });

  it("sends typed words and a tapped example through the same AI call", async () => {
    emptyStorage();
    const calls: string[] = [];
    const callModel: Parameters<typeof modelExtract>[0] = async (request) => {
      calls.push(request.message);
      return { ok: true, output: scriptedAnswer(request.message, request.categoryHint) };
    };
    renderApp("/?view=booking&booking=booking-spa", modelExtract(callModel));
    await toCapture(5);
    writeAndBuild(FREE_TEXT);
    await heading(SAVED_TEXT);
    window.localStorage.clear();
    emptyStorage();

    document.body.innerHTML = "";
    renderApp("/?view=booking&booking=booking-spa", modelExtract(callModel));
    await toCapture(5);
    tapExampleAndBuild();
    await heading(SAVED_TEXT);
    expect(calls).toEqual([FREE_TEXT, SPA_EXAMPLE]);
  });

  it("turns the Build button on only when there are words", async () => {
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture(4);
    expect(buildButton()).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Gentle" } });
    expect(buildButton()).toBeEnabled();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "   " } });
    expect(buildButton()).toBeDisabled();
  });

  it("records a negative preference as an avoid instruction, not a complaint", async () => {
    emptyStorage();
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    tapExampleAndBuild(SPA_AVOID_EXAMPLE);
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(chipsOf("Your spa preferences")).toEqual([
      "Avoid scented products",
      "Hot towel at the end",
    ]);
    const saved = at(storedCards(), 0);
    expect(saved.preferences.map((item) => [item.label, item.avoid === true])).toEqual([
      ["Avoid scented products", true],
      ["Hot towel at the end", false],
    ]);
  });

  it("sends any free text to the model and saves the card it extracts", async () => {
    emptyStorage();
    const extract = vi.fn(scriptedExtract);
    renderApp("/?view=booking&booking=booking-spa", extract);
    await toCapture();
    writeAndBuild(FREE_TEXT);
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(extract).toHaveBeenCalledTimes(1);
    expect(chipsOf("Your spa preferences")).toEqual(["Medium pressure", "Fragrance-free products"]);
    expect(at(storedCards(), 0).preferences.map((item) => item.quote)).toEqual([
      "medium pressure",
      "fragrance-free products",
    ]);
  });

  it("asks for more detail inline when the words hold nothing to save, keeping them", async () => {
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    writeAndBuild("Good experience.");
    expect(await screen.findByText(NEEDS_DETAIL)).toBeInTheDocument();
    await heading(CAPTURE_HEADING);
    expect(screen.getByRole("textbox")).toHaveValue("Good experience.");
    expect(screen.queryByRole("article")).toBeNull();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it("keeps the words and offers Try again when the AI times out, then succeeds", async () => {
    emptyStorage();
    let calls = 0;
    const extract = vi.fn(
      modelExtract(async (request) => {
        calls += 1;
        if (calls === 1) return failingModel("timeout", true);
        return { ok: true, output: scriptedAnswer(request.message, request.categoryHint) };
      }),
    );
    renderApp("/?view=booking&booking=booking-spa", extract);
    await toCapture();
    writeAndBuild(FREE_TEXT);
    expect(await screen.findByText(RETRY_TEXT)).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue(FREE_TEXT);
    expect(storedCards()).toHaveLength(0);
    expect(screen.queryByText(SAVED_TEXT)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(extract).toHaveBeenCalledTimes(2);
    expect(storedCards()).toHaveLength(1);
  });

  it.each([
    ["the gateway is unreachable", failingModel("network", true), RETRY_TEXT],
    ["the server function fails", "throw", RETRY_TEXT],
    [
      "AI isn't set up (no key)",
      failingModel("not_configured", false),
      "AI isn't available for this app right now, so we couldn't build your card. Nothing was saved.",
    ],
    [
      "the AI answer is malformed",
      { ok: false as const, failure: "invalid_json" as const },
      RETRY_TEXT,
    ],
  ] as const)("saves nothing and keeps the words when %s", async (_label, outcome, text) => {
    const extract =
      outcome === "throw"
        ? vi.fn(async () => Promise.reject(new Error("offline")))
        : vi.fn(modelExtract(async () => outcome));
    renderApp("/?view=booking&booking=booking-spa", extract);
    await toCapture();
    writeAndBuild(FREE_TEXT);
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue(FREE_TEXT);
    expect(screen.queryByText(SAVED_TEXT)).toBeNull();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it("rejects an AI answer that fails the schema, and saves nothing", async () => {
    renderApp(
      "/?view=booking&booking=booking-spa",
      modelExtract(async () => ({ ok: true, output: { preferences: "medium pressure" } })),
    );
    await toCapture();
    writeAndBuild(FREE_TEXT);
    expect(await screen.findByText(RETRY_TEXT)).toBeInTheDocument();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it("routes a genuine complaint to the safety screen and saves nothing", async () => {
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    writeAndBuild(COMPLAINT);
    await heading("Sorry the visit wasn't right.");
    expect(screen.getByText("We won't save preferences from this visit.")).toBeInTheDocument();
    expect(screen.queryByRole("article")).toBeNull();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it("sends an old link to the removed Loved step back to Home", async () => {
    renderApp("/?view=loved&booking=booking-spa");
    await heading(HOME);
  });
});

describe("New feedback replaces the card's preferences", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());
  const NEW_FEEDBACK = "I prefer light pressure and please avoid scented oils.";

  it("replaces Priya's old preferences, keeping avoid items and every other card", async () => {
    const priya = PRIYA_CARD;
    storeCards([priya, RAHUL_CARD, SUNITA_CARD]);
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    writeAndBuild(NEW_FEEDBACK);
    await heading(SAVED_TEXT);

    expect(chipsOf("Your spa preferences")).toEqual(["Light pressure", "Avoid scented oils"]);
    const cards = storedCards();
    expect(cards).toHaveLength(3);
    const updated = at(cards, 0);
    expect(updated.id).toBe(priya.id);
    expect(updated.category).toBe("Spa");
    expect(updated.preferredProfessional).toEqual({ id: "priya", name: "Priya" });
    expect(updated.preferences.map((item) => [item.label, item.avoid === true])).toEqual([
      ["Light pressure", false],
      ["Avoid scented oils", true],
    ]);
    // Rahul's and Sunita's cards are untouched.
    expect(at(cards, 1)).toEqual(RAHUL_CARD);
    expect(at(cards, 2)).toEqual(SUNITA_CARD);
  });

  it("never shows a chip twice when the same feedback is given again", async () => {
    storeCards([PRIYA_CARD]);
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    tapExampleAndBuild();
    await heading(SAVED_TEXT);
    expect(chipsOf("Your spa preferences")).toEqual([
      "Medium pressure",
      "Fragrance-free oil",
      "Feet first",
      "Swedish technique",
    ]);
    expect(storedCards()).toHaveLength(1);
  });

  it("keeps the old card and the customer's words when AI extraction fails", async () => {
    const priya = at(INITIAL_PREFERENCE_CARDS, 0);
    storeCards([priya, RAHUL_CARD]);
    renderApp(
      "/?view=booking&booking=booking-spa",
      modelExtract(async () => failingModel("timeout", true)),
    );
    await toCapture();
    writeAndBuild(NEW_FEEDBACK);
    expect(await screen.findByText(RETRY_TEXT)).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue(NEW_FEEDBACK);
    expect(screen.queryByText(SAVED_TEXT)).toBeNull();
    expect(storedCards()).toEqual([priya, RAHUL_CARD]);
  });

  it("keeps the old card and shows no success when storage refuses the save", async () => {
    const priya = at(INITIAL_PREFERENCE_CARDS, 0);
    storeCards([priya, RAHUL_CARD]);
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    try {
      writeAndBuild(NEW_FEEDBACK);
      await heading("Your card wasn't saved");
      expect(screen.queryByText(SAVED_TEXT)).toBeNull();
    } finally {
      setItem.mockRestore();
    }
    expect(storedCards()).toEqual([priya, RAHUL_CARD]);
  });
});

describe("Entry B: book again (service-oriented)", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  const PRIYA_NEXT = "Today, 9 December · 11:30 AM";

  function option(label: string, name: string) {
    return screen.getByRole("region", { name: `${label}: ${name}` });
  }

  it("lists only completed services with their last booking date: no names, no availability", async () => {
    renderApp("/?view=book-again");
    await heading("Book again");
    const links = await screen.findAllByRole("link", { name: /Last booked/ });
    expect(links.map((link) => link.textContent)).toEqual([
      "Swedish massageLast booked Yesterday, 8 December",
      "Men's groomingLast booked Wednesday, 18 November",
      "Bathroom cleaningLast booked Monday, 9 November",
    ]);
    expect(screen.queryByText(/Priya|Rahul|Sunita/)).toBeNull();
    expect(screen.queryByText(/Next free|Next available|available/i)).toBeNull();
    expect(screen.queryByText(/Kitchen/)).toBeNull();
  });

  /** The Best available option: service-led, with no professional's name or rating. */
  function bestOption() {
    return screen.getByRole("region", { name: "Best available" });
  }
  const OTHER_NAMES = /Anita|Meena|Arjun|Dev|Leela|Ritu/;

  it("offers Sunita (available) beside an unnamed Best available; both open the selector", async () => {
    emptyStorage();
    renderApp("/?view=book-again");
    fireEvent.click(await screen.findByRole("link", { name: /Bathroom cleaning/ }));
    await heading("Bathroom cleaning");
    const sunita = option("Your previous professional", "Sunita");
    await waitFor(() =>
      expect(sunita).toHaveTextContent("Next available: Today, 9 December · 9:00 AM"),
    );
    const best = bestOption();
    // The earliest time across the service's other professionals, with no name or rating.
    await waitFor(() =>
      expect(best).toHaveTextContent("Earliest available: Today, 9 December · 8:30 AM"),
    );
    expect(best).not.toHaveTextContent(OTHER_NAMES);
    expect(best).not.toHaveTextContent(/out of 5|\d\.\d/);
    expect(screen.queryByText(OTHER_NAMES)).toBeNull();
    expect(screen.queryByText(/isn't available/)).toBeNull();
    expect(screen.queryByRole("link", { name: /Preference Card/ })).toBeNull();

    fireEvent.click(within(sunita).getByRole("link", { name: "Book with Sunita" }));
    await heading("Choose a time with Sunita");
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("Bathroom cleaning");
    fireEvent.click(within(bestOption()).getByRole("link", { name: "Book best available" }));
    await heading("Choose a time");
    expect(screen.getByText("Bathroom cleaning · Best available")).toBeInTheDocument();
    expect(screen.queryByText(OTHER_NAMES)).toBeNull();
    const next = await screen.findByRole("radio", { name: /Next available/ });
    expect(next).toHaveTextContent("8:30 AM");
    fireEvent.click(next);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await heading("Time selected");
    expect(screen.getByText("Best available")).toBeInTheDocument();
    expect(screen.queryByText(OTHER_NAMES)).toBeNull();
    expect(screen.queryByText(/out of 5/)).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("No appointment has been booked");
    expect(storedCards()).toEqual([]);
  });

  it("shows Rahul unavailable with the same three choices as Priya", async () => {
    emptyStorage();
    renderApp("/?view=book-again&booking=booking-grooming");
    await heading("Men's grooming");
    const rahul = option("Your previous professional", "Rahul");
    expect(await within(rahul).findByText("Rahul isn't available right now.")).toBeVisible();
    await waitFor(() =>
      expect(rahul).toHaveTextContent("Next available: Today, 9 December · 10:00 AM"),
    );
    const actions = screen
      .getAllByRole("link")
      .map((link) => link.textContent)
      .filter((text) => text !== null && !/Back/.test(text));
    expect(actions).toEqual([
      "Check Rahul's next available slot",
      "Find someone like Rahul",
      "Skip · show all available professionals",
      "Book best available",
    ]);
    await waitFor(() =>
      expect(bestOption()).toHaveTextContent("Earliest available: Today, 9 December · 9:00 AM"),
    );
    expect(screen.queryByText(OTHER_NAMES)).toBeNull();

    fireEvent.click(screen.getByRole("link", { name: "Check Rahul's next available slot" }));
    await heading("Choose a time with Rahul");
    expect(await screen.findByRole("radio", { name: /Next available/ })).toHaveTextContent(
      "10:00 AM",
    );
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("Men's grooming");
    // No card yet: the existing AI card creation, then similar professionals.
    fireEvent.click(screen.getByRole("link", { name: "Find someone like Rahul" }));
    await heading("What did you like about your experience with Rahul?");
    tapExampleAndBuild("A low fade, a sharp beard line and no hair products.");
    await reviewAndSave();
    fireEvent.click(screen.getByRole("link", { name: "Done" }));
    await heading("Someone like Rahul");
    const rows = within(
      screen.getByRole("region", { name: "Matching professionals" }),
    ).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(row).toHaveTextContent(/\d of \d preferences match/);
  });

  it("shows which previous professionals have a Preference Card saved", async () => {
    renderApp("/?view=book-again&booking=booking-spa");
    await heading("Swedish massage");
    expect(
      await within(option("Your previous professional", "Priya")).findByText(
        "No Preference Card saved",
      ),
    ).toBeVisible();
    renderAgain("/?view=book-again&booking=booking-grooming");
    await heading("Men's grooming");
    expect(
      await within(option("Your previous professional", "Rahul")).findByText(
        "Preference Card saved",
      ),
    ).toBeVisible();
  });

  it("with the demo's saved card, Find someone like Rahul shows his three tiles, then Dev and Arjun", async () => {
    renderApp("/?view=book-again&booking=booking-grooming");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Rahul" }));
    await heading("Someone like Rahul");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(chipsOf("Your men's grooming preferences")).toEqual([
      "Low fade",
      "Beard line-up",
      "Quick service",
    ]);
    const edit = screen.getByRole("link", { name: "Edit card" });
    expect(edit.querySelector("svg")).not.toBeNull();
    const rows = within(
      screen.getByRole("region", { name: "Matching professionals" }),
    ).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(at(rows, 0)).toHaveTextContent("Dev");
    expect(at(rows, 0)).toHaveTextContent("2 of 3 preferences match");
    expect(at(rows, 1)).toHaveTextContent("Arjun");
    expect(at(rows, 1)).toHaveTextContent("1 of 3 preferences match");
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
    fireEvent.click(edit);
    await heading("Your men's grooming preferences");
    expect(screen.getByRole("button", { name: "Edit card" })).toBeInTheDocument();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it("without a card, Find someone like Priya opens card creation; Anita and Meena only after the save", async () => {
    const router = renderApp("/?view=book-again&booking=booking-spa");
    await heading("Swedish massage");
    expect(
      await within(option("Your previous professional", "Priya")).findByText(
        "No Preference Card saved",
      ),
    ).toBeVisible();
    expect(storedCards().some((card) => card.preferredProfessional?.id === "priya")).toBe(false);
    fireEvent.click(screen.getByRole("link", { name: "Find someone like Priya" }));
    await heading(FIND_SIMILAR_HEADING);
    expect(router.state.location.search).toMatchObject({
      view: "describe",
      booking: "booking-spa",
    });
    expect(screen.queryByText(/Anita|Meena/)).toBeNull();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
    tapExampleAndBuild();
    // Review the extracted preferences before anything is saved.
    await heading(REVIEW_HEADING);
    const reviewed = chipsOf("Your spa preferences");
    expect(reviewed.length).toBeGreaterThan(0);
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
    expect(screen.queryByText(/Anita|Meena/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save Preference Card" }));
    await heading(SAVED_TEXT);
    expect(screen.queryByText(/Anita|Meena/)).toBeNull();
    const priyaCard = storedCards().find((card) => card.preferredProfessional?.id === "priya");
    expect(priyaCard?.preferences.map((item) => item.label)).toEqual(reviewed);
    fireEvent.click(screen.getByRole("link", { name: "Done" }));
    await heading("Someone like Priya");
    expect(router.state.location.search).toMatchObject({ view: "matches", booking: "booking-spa" });
    const rows = within(
      screen.getByRole("region", { name: "Matching professionals" }),
    ).getAllByRole("listitem");
    expect(rows.map((row) => within(row).getByText(/^(Anita|Meena)$/).textContent)).toEqual([
      "Anita",
      "Meena",
    ]);
  });

  it("with Rahul's card, Find someone like Rahul goes straight to the matches", async () => {
    storeCards([RAHUL_CARD]);
    renderApp("/?view=book-again&booking=booking-grooming");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Rahul" }));
    await heading("Someone like Rahul");
    expect(screen.getByText("Matched to your Preference Card.")).toBeInTheDocument();
    expect(storedCards()).toEqual([RAHUL_CARD]);
  });

  it("shows Priya isn't available right now, her next slot, her two choices and Best available", async () => {
    renderApp("/?view=book-again&booking=booking-spa");
    await heading("Swedish massage");
    expect(screen.getByText("Last booked", { exact: false })).toHaveTextContent(
      "Last booked Yesterday, 8 December",
    );
    const priya = option("Your previous professional", "Priya");
    expect(await within(priya).findByText("Priya isn't available right now.")).toBeVisible();
    await waitFor(() => expect(priya).toHaveTextContent(`Next available: ${PRIYA_NEXT}`));
    expect(
      within(priya).getByRole("link", { name: "Check Priya's next available slot" }),
    ).toBeInTheDocument();
    expect(
      within(priya).getByRole("link", { name: "Find someone like Priya" }),
    ).toBeInTheDocument();
    const best = bestOption();
    expect(within(best).getByRole("link", { name: "Book best available" })).toBeInTheDocument();
    await waitFor(() =>
      expect(best).toHaveTextContent("Earliest available: Today, 9 December · 9:30 AM"),
    );
    // Only Priya is named: Best available shows no professional or rating.
    expect(screen.queryByText(OTHER_NAMES)).toBeNull();
    // Only the next slot: no list of times, no "selected time", no sample or time-zone copy.
    expect(screen.queryByText(/sample/i)).toBeNull();
    expect(screen.queryByText(/selected time|Asia\/Kolkata|time zone|48 hours/i)).toBeNull();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("checks Priya's next slot: the selector highlights it, and another slot can be chosen", async () => {
    const router = renderApp("/?view=book-again&booking=booking-spa");
    fireEvent.click(await screen.findByRole("link", { name: "Check Priya's next available slot" }));
    await heading("Choose a time with Priya");
    const dates = within(await screen.findByRole("radiogroup", { name: "Date" })).getAllByRole(
      "radio",
    );
    expect(dates.map((date) => date.textContent)).toEqual([
      "Today9 December",
      "Tomorrow10 December",
    ]);
    expect(at(dates, 0)).toHaveAttribute("aria-checked", "true");
    const times = () =>
      within(screen.getByRole("radiogroup", { name: "Time" })).getAllByRole("radio");
    expect(times().map((time) => time.textContent)).toEqual([
      "11:30 AMNext available",
      "3:00 PM",
      "6:30 PM",
    ]);
    // Highlighted, never selected for the customer: no "Selected" until they choose.
    expect(at(times(), 0)).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByText(/Selected/)).toBeNull();
    expect(screen.queryByText(/sample|Asia\/Kolkata|time zone|48 hours/i)).toBeNull();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();

    fireEvent.click(at(dates, 1));
    expect(times().map((time) => time.textContent)).toEqual(["11:30 AM", "3:00 PM", "6:30 PM"]);
    fireEvent.click(screen.getByRole("radio", { name: "3:00 PM" }));
    expect(screen.getByText(/^Selected:/).parentElement).toHaveTextContent(
      "Selected: Tomorrow, 10 December · 3:00 PM",
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await heading("Time selected");
    expect(router.state.location.search).toEqual({
      view: "appointment",
      who: "priya",
      at: "2026-12-10T15:00",
      booking: "booking-spa",
    });
    expect(screen.getByText("Tomorrow, 10 December")).toBeInTheDocument();
    expect(screen.getByText("3:00 PM")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Prototype only. No appointment has been booked.",
    );
    // A selected time never touches the saved cards.
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);

    // Back keeps the selection.
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("Choose a time with Priya");
    expect(screen.getByRole("radio", { name: "3:00 PM" })).toHaveAttribute("aria-checked", "true");
  });

  it("never shows past times: late in the evening, today's slots are gone", async () => {
    vi.setSystemTime(kolkata(9, 19));
    renderApp("/?view=choose&who=priya&booking=booking-spa");
    await heading("Choose a time with Priya");
    const dates = within(await screen.findByRole("radiogroup", { name: "Date" })).getAllByRole(
      "radio",
    );
    expect(dates.map((date) => date.textContent)).toEqual([
      "Tomorrow10 December",
      "Friday11 December",
    ]);
    expect(screen.getByRole("radio", { name: /Next available/ })).toHaveTextContent("11:30 AM");
  });

  it("does not confirm a time that has passed or isn't one of the professional's slots", async () => {
    renderApp("/?view=appointment&who=priya&at=2026-12-09T07:00&booking=booking-spa");
    await heading("That time is no longer available");
    expect(screen.getByRole("link", { name: "Choose another time" })).toBeInTheDocument();
  });

  it("with Priya's card, Find someone like Priya shows Anita and Meena with genuine matches", async () => {
    storeCards([PRIYA_CARD]);
    renderApp("/?view=book-again&booking=booking-spa");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading("Someone like Priya");
    expect(screen.getByText("Matched to your Preference Card.")).toBeInTheDocument();
    const rows = within(
      screen.getByRole("region", { name: "Matching professionals" }),
    ).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(at(rows, 0)).toHaveTextContent("Anita");
    expect(at(rows, 0)).toHaveTextContent("3 of 4 preferences match");
    expect(at(rows, 1)).toHaveTextContent("Meena");
    expect(at(rows, 1)).toHaveTextContent("2 of 4 preferences match");
    await waitFor(() =>
      expect(at(rows, 0)).toHaveTextContent("Next available: Today, 9 December · 10:00 AM"),
    );
    fireEvent.click(within(at(rows, 1)).getByRole("link", { name: "Choose a time with Meena" }));
    await heading("Choose a time with Meena");
    fireEvent.click(await screen.findByRole("radio", { name: /Next available/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await heading("Time selected");
    expect(screen.getByRole("status")).toHaveTextContent("No appointment has been booked");
    expect(storedCards()).toEqual([PRIYA_CARD]);
  });

  it("without a card, creates one with the AI flow, saves it, then shows Anita and Meena", async () => {
    emptyStorage();
    renderApp("/?view=book-again&booking=booking-spa");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading(FIND_SIMILAR_HEADING);
    expect(screen.queryByText(/preferences match/)).toBeNull();
    tapExampleAndBuild();
    await reviewAndSave();
    const [saved] = storedCards();
    expect(saved?.preferredProfessional).toEqual({ id: "priya", name: "Priya" });
    fireEvent.click(screen.getByRole("link", { name: "Done" }));
    await heading("Someone like Priya");
    const rows = within(
      screen.getByRole("region", { name: "Matching professionals" }),
    ).getAllByRole("listitem");
    expect(rows.map((row) => within(row).getByText(/^(Anita|Meena)$/).textContent)).toEqual([
      "Anita",
      "Meena",
    ]);
    for (const row of rows) {
      expect(row).toHaveTextContent(
        new RegExp(`\\d of ${saved?.preferences.length ?? 0} preferences match`),
      );
    }
  });

  it("shows Meena 2 of 2 and Anita 1 of 2 for a two-preference Spa card", async () => {
    emptyStorage();
    renderApp("/?view=book-again&booking=booking-spa");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading(FIND_SIMILAR_HEADING);
    writeAndBuild("I prefer light pressure and please avoid scented oils.");
    await reviewAndSave();
    fireEvent.click(screen.getByRole("link", { name: "Done" }));
    await heading("Someone like Priya");
    const rows = within(
      screen.getByRole("region", { name: "Matching professionals" }),
    ).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(at(rows, 0)).toHaveTextContent("Meena");
    expect(at(rows, 0)).toHaveTextContent("2 of 2 preferences match");
    expect(at(rows, 1)).toHaveTextContent("Anita");
    expect(at(rows, 1)).toHaveTextContent("1 of 2 preferences match");
  });

  it("shows the same Meena 2 of 2 and Anita 1 of 2 from Your professionals", async () => {
    emptyStorage();
    renderApp("/?view=professional&pro=priya");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading(CAPTURE_HEADING);
    writeAndBuild("I prefer light pressure and please avoid scented oils.");
    await heading(SAVED_TEXT);
    fireEvent.click(screen.getByRole("link", { name: "Done" }));
    await heading("Someone like Priya");
    const rows = within(
      screen.getByRole("region", { name: "Matching professionals" }),
    ).getAllByRole("listitem");
    expect(at(rows, 0)).toHaveTextContent("Meena");
    expect(at(rows, 0)).toHaveTextContent("2 of 2 preferences match");
    expect(at(rows, 1)).toHaveTextContent("Anita");
    expect(at(rows, 1)).toHaveTextContent("1 of 2 preferences match");
  });

  it("keeps the next slot the same on every screen", async () => {
    storeCards([PRIYA_CARD]);
    renderApp("/?view=book-again&booking=booking-spa");
    await heading("Swedish massage");
    await waitFor(() =>
      expect(bestOption()).toHaveTextContent("Earliest available: Today, 9 December · 9:30 AM"),
    );
    fireEvent.click(screen.getByRole("link", { name: "Book best available" }));
    await heading("Choose a time");
    expect(await screen.findByRole("radio", { name: /Next available/ })).toHaveTextContent(
      "9:30 AM",
    );
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("Swedish massage");
    fireEvent.click(screen.getByRole("link", { name: "Find someone like Priya" }));
    await heading("Someone like Priya");
    const anita = at(
      within(screen.getByRole("region", { name: "Matching professionals" })).getAllByRole(
        "listitem",
      ),
      0,
    );
    await waitFor(() =>
      expect(anita).toHaveTextContent("Next available: Today, 9 December · 10:00 AM"),
    );
    fireEvent.click(within(anita).getByRole("link", { name: "Choose a time with Anita" }));
    await heading("Choose a time with Anita");
    expect(await screen.findByRole("radio", { name: /Next available/ })).toHaveTextContent(
      "10:00 AM",
    );
    expect(screen.getByRole("radio", { name: /Today/ })).toHaveAttribute("aria-checked", "true");
  });

  it("supports browser Back", async () => {
    storeCards([PRIYA_CARD]);
    const router = renderApp("/?view=book-again");
    fireEvent.click(await screen.findByRole("link", { name: /Swedish massage/ }));
    await heading("Swedish massage");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading("Someone like Priya");
    router.history.back();
    await heading("Swedish massage");
    router.history.back();
    await heading("Book again");
  });
});

describe("Entry C: your professionals (professional-oriented)", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("lists Priya, Rahul and Sunita with their services and whether they have a card", async () => {
    renderApp("/?view=professionals");
    await heading("Your professionals");
    // The demo starts with Rahul's card only.
    expect(await screen.findByRole("link", { name: /Priya · Spa/ })).toHaveTextContent(
      "No card yet",
    );
    expect(screen.getByRole("link", { name: /Rahul · Men's grooming/ })).toHaveTextContent(
      "Preference card saved",
    );
    expect(screen.getByRole("link", { name: /Sunita · Bathroom cleaning/ })).toHaveTextContent(
      "No card yet",
    );
  });

  it("books Sunita on her own screen: the selector, Continue, no card needed", async () => {
    const router = renderApp("/?view=professionals");
    fireEvent.click(await screen.findByRole("link", { name: /Sunita · Bathroom cleaning/ }));
    await heading("Sunita");
    expect(screen.getByText("Bathroom cleaning")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Choose a date and time" })).toBeVisible();
    const time = await screen.findByRole("radio", { name: /Next available/ });
    expect(time).toHaveTextContent("9:00 AM");
    expect(time).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByText(/Selected/)).toBeNull();
    expect(screen.queryByText(/sample|Asia\/Kolkata|time zone|48 hours/i)).toBeNull();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();

    fireEvent.click(screen.getByRole("radio", { name: "12:30 PM" }));
    expect(screen.getByText(/^Selected:/).parentElement).toHaveTextContent(
      "Selected: Today, 9 December · 12:30 PM",
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await heading("Time selected");
    expect(router.state.location.search).toMatchObject({
      view: "appointment",
      who: "sunita",
      at: "2026-12-09T12:30",
      pro: "sunita",
    });
    expect(screen.getByRole("status")).toHaveTextContent("No appointment has been booked");
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("Sunita");
  });

  it("offers an optional Preference Card below the selector, then returns to the professional", async () => {
    renderApp("/?view=professional&pro=sunita");
    await heading("Sunita");
    const optional = screen.getByRole("region", { name: /Preference Card/ });
    expect(optional).toHaveTextContent("You don't need one to book.");
    // The selector comes first.
    expect(
      screen.getByRole("radiogroup", { name: "Date" }).compareDocumentPosition(optional) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(within(optional).getByRole("link", { name: "Create a Preference Card" }));
    await heading("What did you like about Sunita?");
    expect(screen.getByRole("textbox", { name: "Tell us what Sunita did well." })).toHaveValue("");
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Sunita scrubbed the grout carefully and left the floor dry." },
    });
    fireEvent.click(buildButton());
    await heading(SAVED_TEXT);
    expect(screen.getByText(/Preferred professional:/)).toHaveTextContent("Sunita");
    fireEvent.click(screen.getByRole("link", { name: "Done" }));
    await heading("Sunita");
    // The card now shows below the selector, with edit and delete.
    expect(chipsOf("Your bathroom cleaning preferences")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Edit card" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Sunita's card" })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Date" })).toBeInTheDocument();
  });

  it("keeps Sunita's avoid example as an avoid chip", async () => {
    renderApp("/?view=professional&pro=sunita");
    fireEvent.click(await screen.findByRole("link", { name: "Create a Preference Card" }));
    await heading("What did you like about Sunita?");
    tapExampleAndBuild("Avoid strongly scented cleaning products.");
    await heading(SAVED_TEXT);
    const chips = chipsOf("Your bathroom cleaning preferences");
    expect(chips).toHaveLength(1);
    expect(at(chips, 0)).toMatch(/^Avoid /);
  });

  it("shows Priya unavailable with her next slot in one line and two actions", async () => {
    storeCards([PRIYA_CARD]);
    renderApp("/?view=professional&pro=priya");
    await heading("Priya");
    expect(await screen.findByText("Priya isn't available right now.")).toBeVisible();
    await waitFor(() =>
      expect(screen.getByText(/^Next available:/)).toHaveTextContent(
        "Next available: Today, 9 December · 11:30 AM",
      ),
    );
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByText(/sample|Asia\/Kolkata|time zone|48 hours/i)).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Choose Priya's next available slot" }));
    await heading("Choose a time with Priya");
    expect(await screen.findByRole("radio", { name: /Next available/ })).toHaveTextContent(
      "11:30 AM",
    );
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("Priya");
    fireEvent.click(screen.getByRole("link", { name: "Find someone like Priya" }));
    await heading("Someone like Priya");
    expect(screen.getByText("3 of 4 preferences match")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("Priya");
  });

  it("without Priya's card, Find someone like Priya creates one with the AI, then Anita and Meena", async () => {
    emptyStorage();
    renderApp("/?view=professional&pro=priya");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading(CAPTURE_HEADING);
    tapExampleAndBuild();
    await heading(SAVED_TEXT);
    fireEvent.click(screen.getByRole("link", { name: "Done" }));
    await heading("Someone like Priya");
    expect(screen.getByText("Anita")).toBeInTheDocument();
    expect(screen.getByText("Meena")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("Priya");
    expect(screen.getByRole("button", { name: "Edit card" })).toBeInTheDocument();
  });

  it("edits Priya's card inline: change, remove and add, then save explicitly", async () => {
    storeCards([PRIYA_CARD]);
    renderApp("/?view=professional&pro=priya");
    await heading("Priya");
    fireEvent.click(await screen.findByRole("button", { name: "Edit card" }));

    const first = screen.getByRole("textbox", { name: "Preference 1" });
    expect(first).toHaveValue("Medium pressure");
    fireEvent.change(first, { target: { value: "Light pressure" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove Swedish technique" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Add a preference" }), {
      target: { value: "Avoid strong pressure" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    // Nothing is saved until the customer says so.
    expect(storedCards()).toEqual([PRIYA_CARD]);
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(chipsOf("Your spa preferences")).toEqual([
      "Light pressure",
      "Fragrance-free oil",
      "Feet first",
      "Avoid strong pressure",
    ]);
    const cards = storedCards();
    expect(cards).toHaveLength(1);
    const edited = at(cards, 0);
    const sample = PRIYA_CARD;
    expect(edited.id).toBe(sample.id);
    expect(edited.preferredProfessional).toEqual({ id: "priya", name: "Priya" });
    expect(edited.preferences[1]).toEqual(sample.preferences[1]);
    expect(edited.preferences[0]).toMatchObject({ label: "Light pressure", source: "customer" });
    expect(edited.preferences[3]).toMatchObject({ label: "Avoid strong pressure", avoid: true });
  });

  it("leaves the card as it was on Cancel, and won't save an empty card", async () => {
    storeCards([PRIYA_CARD]);
    renderApp("/?view=professional&pro=priya");
    await heading("Priya");
    fireEvent.click(await screen.findByRole("button", { name: "Edit card" }));
    for (const name of ["Medium pressure", "Fragrance-free oil", "Feet first", "Swedish technique"])
      fireEvent.click(screen.getByRole("button", { name: `Remove ${name}` }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Keep at least one preference on the card.")).toBeVisible();
    expect(storedCards()).toEqual([PRIYA_CARD]);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(chipsOf("Your spa preferences")).toHaveLength(4);
    expect(storedCards()).toEqual([PRIYA_CARD]);
  });
});

describe("Deleting a professional's card", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("deletes only Rahul's card after confirmation; Priya and Sunita are untouched", async () => {
    const priya = PRIYA_CARD;
    storeCards([priya, RAHUL_CARD, SUNITA_CARD]);
    renderApp("/?view=professional&pro=rahul");
    await heading("Rahul");

    // Keep card: nothing changes.
    fireEvent.click(await screen.findByRole("button", { name: "Delete Rahul's card" }));
    fireEvent.click(await screen.findByRole("button", { name: "Keep card" }));
    expect(storedCards()).toEqual([priya, RAHUL_CARD, SUNITA_CARD]);

    fireEvent.click(screen.getByRole("button", { name: "Delete Rahul's card" }));
    expect(await screen.findByText("Delete Rahul's card?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete card" }));

    await heading("Your professionals");
    expect(screen.getByRole("status")).toHaveTextContent("Rahul's card was deleted.");
    expect(screen.getByRole("link", { name: /Rahul · Men's grooming/ })).toHaveTextContent(
      "No card yet",
    );
    expect(storedCards()).toEqual([priya, SUNITA_CARD]);

    // Rahul can get a new card: he isn't available, so Find someone like Rahul creates it.
    fireEvent.click(screen.getByRole("link", { name: /Rahul · Men's grooming/ }));
    await heading("Rahul");
    expect(await screen.findByText("Rahul isn't available right now.")).toBeVisible();
    fireEvent.click(screen.getByRole("link", { name: "Find someone like Rahul" }));
    await heading("What did you like about Rahul?");
    tapExampleAndBuild("A low fade, a sharp beard line and no hair products.");
    await heading(SAVED_TEXT);
    expect(screen.getByText(/Preferred professional:/)).toHaveTextContent("Rahul");
    const cards = storedCards();
    expect(cards).toHaveLength(3);
    expect(cards.find((card) => card.preferredProfessional?.id === "priya")).toEqual(priya);
    expect(cards.find((card) => card.preferredProfessional?.id === "sunita")).toEqual(SUNITA_CARD);
  });

  it("deletes from inside the editor too", async () => {
    storeCards([PRIYA_CARD, SUNITA_CARD]);
    renderApp("/?view=professional&pro=sunita");
    await heading("Sunita");
    fireEvent.click(await screen.findByRole("button", { name: "Edit card" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete card" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete card" }));
    await heading("Your professionals");
    expect(screen.getByRole("link", { name: /Sunita · Bathroom cleaning/ })).toHaveTextContent(
      "No card yet",
    );
    expect(storedCards()).toEqual([PRIYA_CARD]);
  });

  it("deletes Priya's card without changing Rahul's or Sunita's; Find someone like Priya then asks for a card", async () => {
    storeCards([PRIYA_CARD, RAHUL_CARD, SUNITA_CARD]);
    renderApp("/?view=professional&pro=priya");
    await heading("Priya");
    fireEvent.click(await screen.findByRole("button", { name: "Delete Priya's card" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete card" }));
    await heading("Your professionals");
    expect(storedCards()).toEqual([RAHUL_CARD, SUNITA_CARD]);
    renderAgain("/?view=book-again&booking=booking-spa");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading(FIND_SIMILAR_HEADING);
  });
});

describe("Reset demo", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  function otherKeys(): string[] {
    return Object.keys(window.localStorage).filter((key) => key !== STORAGE_KEY);
  }

  async function resetFromHome() {
    fireEvent.click(await screen.findByRole("button", { name: "Reset demo" }));
    expect(await screen.findByText("Reset the demo?")).toBeInTheDocument();
    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Reset demo" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  }

  it("restores the initial cards only after confirmation, and never on its own", async () => {
    const editedPriya = {
      ...at(INITIAL_PREFERENCE_CARDS, 0),
      preferences: [{ id: "x", label: "Light pressure", quote: "", source: "customer" as const }],
    };
    storeCards([editedPriya, RAHUL_CARD, SUNITA_CARD]);
    window.localStorage.setItem("preference-card:corrupted-backup:old", "[old cards]");

    renderApp("/");
    await heading(HOME);
    // Visiting Home changes nothing.
    expect(storedCards()).toEqual([editedPriya, RAHUL_CARD, SUNITA_CARD]);
    // Cancel changes nothing.
    fireEvent.click(screen.getByRole("button", { name: "Reset demo" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(storedCards()).toEqual([editedPriya, RAHUL_CARD, SUNITA_CARD]);

    await resetFromHome();
    await heading(HOME);
    expect(screen.getByRole("status")).toHaveTextContent("The demo was reset.");
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
    // No old card is left under another key.
    expect(otherKeys()).toEqual([]);

    // After a refresh, the reset data is what the app shows.
    renderAgain("/?view=professionals");
    // The demo starts with Rahul's card only.
    expect(await screen.findByRole("link", { name: /Priya · Spa/ })).toHaveTextContent(
      "No card yet",
    );
    expect(screen.getByRole("link", { name: /Rahul · Men's grooming/ })).toHaveTextContent(
      "Preference card saved",
    );
    expect(screen.getByRole("link", { name: /Sunita · Bathroom cleaning/ })).toHaveTextContent(
      "No card yet",
    );
  });

  it("works repeatedly, after a refresh, and clears an unfinished journey", async () => {
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Half-written words" } });
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("How was your visit?");
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading(HOME);
    await resetFromHome();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
    // The unfinished capture is gone.
    renderAgain("/?view=worked&booking=booking-spa");
    await heading("How was your visit?");

    storeCards([RAHUL_CARD]);
    renderAgain("/");
    await resetFromHome();
    const first = window.localStorage.getItem(STORAGE_KEY);
    renderAgain("/");
    await resetFromHome();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(first);
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it("keeps Home's three entry points first, with Reset demo as a quiet secondary action", async () => {
    renderApp("/");
    await heading(HOME);
    const entries = within(screen.getByRole("navigation", { name: "Ways to start" })).getAllByRole(
      "link",
    );
    expect(entries).toHaveLength(3);
    const reset = screen.getByRole("button", { name: "Reset demo" });
    expect(screen.getByRole("navigation", { name: "Ways to start" })).not.toContainElement(reset);
  });
});

describe("Kitchen deep clean is not offered", () => {
  afterEach(() => window.localStorage.clear());

  it("is missing from the service choices and every booking list", async () => {
    renderApp("/?view=describe");
    await heading("Describe how you like it");
    expect(screen.queryByText(/Kitchen/)).toBeNull();
    renderAgain("/?view=booking");
    await screen.findAllByRole("link", { name: /·/ });
    expect(screen.queryByText(/Kitchen/)).toBeNull();
    renderAgain("/?view=describe&category=Kitchen%20cleaning");
    await heading("Describe how you like it");
    expect(screen.queryByText(/Kitchen/)).toBeNull();
  });
});

describe("Safeguards", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("builds and saves once when Build is clicked twice, and ignores a double-click", async () => {
    emptyStorage();
    const extract = vi.fn(scriptedExtract);
    renderApp("/?view=booking&booking=booking-spa", extract);
    await toCapture();
    fireEvent.click(screen.getByRole("button", { name: `Use the example: ${SPA_EXAMPLE}` }));
    const build = buildButton();
    fireEvent.click(build);
    fireEvent.click(build);
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(extract).toHaveBeenCalledTimes(1);
    expect(storedCards()).toHaveLength(1);
    fireEvent.click(screen.getByRole("link", { name: "Done" }), { detail: 2 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.getByText(SAVED_TEXT)).toBeInTheDocument();
  });

  it("does not save when browser storage refuses the write, and offers Try again", async () => {
    emptyStorage();
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    try {
      tapExampleAndBuild();
      await heading("Your card wasn't saved");
      expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    } finally {
      setItem.mockRestore();
    }
    expect(storedCards()).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(storedCards()).toHaveLength(1);
  });

  it.each([
    ["the saving step without a draft", "/?view=confirm"],
    ["the result screen without a submission", "/?view=result"],
  ])("returns %s to Home", async (_label, url) => {
    const router = renderApp(url);
    await heading(HOME);
    await waitFor(() => expect(router.state.location.search).toEqual({}));
  });

  it("shows Home for the removed review screen", async () => {
    renderApp("/?view=review");
    await heading(HOME);
  });

  it("returns capture without a rating to the rating for that booking", async () => {
    const router = renderApp("/?view=worked&booking=booking-spa");
    await heading("How was your visit?");
    expect(router.state.location.search).toEqual({ view: "booking", booking: "booking-spa" });
  });

  it.each([
    ["an unknown booking", "/?view=worked&booking=booking-nope", "Rate a recent booking"],
    ["an unknown card", "/?view=matches&card=card-nope", "We couldn't find that card"],
    [
      "an unknown professional",
      "/?view=professional&pro=nobody",
      "We couldn't find that professional",
    ],
    ["a missing book-again booking", "/?view=book-again&booking=x", "Book again"],
  ])("handles %s safely", async (_label, url, title) => {
    renderApp(url);
    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeInTheDocument();
  });

  it("keeps saved cards after a refresh", async () => {
    emptyStorage();
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    tapExampleAndBuild();
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    const cardId = at(storedCards(), 0).id;
    document.body.innerHTML = "";
    renderApp(`/?view=card&card=${cardId}`);
    await heading("Your spa preferences");
    expect(chipsOf("Your spa preferences")).toHaveLength(4);
  });
});

describe("Your cards", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("deletes a card only after confirmation", async () => {
    storeCards([PRIYA_CARD]);
    renderApp("/?view=cards");
    await heading("Your preference cards");
    fireEvent.click(screen.getByRole("button", { name: "Delete your Spa card" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep card" }));
    expect(storedCards()).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Delete your Spa card" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete card" }),
    );
    await waitFor(() => expect(storedCards()).toHaveLength(0));
    expect(await screen.findByRole("status")).toHaveTextContent(/Spa/);
  });
});

describe("Entry A: Don't ask me again", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearCardPromptOptOut();
  });
  afterEach(() => {
    window.localStorage.clear();
    clearCardPromptOptOut();
  });

  it("stores the opt-out, closes the prompt and confirms with a toast", async () => {
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture(4);
    fireEvent.click(screen.getByRole("button", { name: "Don't ask me again" }));
    await heading(HOME);
    expect(
      await screen.findByText(
        "We won't ask after ratings again. You can still create a card from Your professionals.",
      ),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(CARD_PROMPT_OPT_OUT_KEY)).toBe("1");
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it.each([3, 4, 5])("while opted out, %i stars go straight back Home", async (stars) => {
    optOutOfCardPrompt();
    const extract = vi.fn(scriptedExtract);
    renderApp("/?view=booking&booking=booking-spa", extract);
    await rateAndContinue(stars);
    await heading(HOME);
    expect(screen.queryByText(CAPTURE_HEADING)).toBeNull();
    expect(extract).not.toHaveBeenCalled();
  });

  it.each([1, 2])("while opted out, %i stars still show the Sorry screen", async (stars) => {
    optOutOfCardPrompt();
    renderApp("/?view=booking&booking=booking-spa");
    await rateAndContinue(stars);
    await heading("Sorry the visit wasn't right.");
  });

  it("falls back to memory when the browser refuses storage", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("refused");
    });
    try {
      optOutOfCardPrompt();
      expect(isCardPromptOptedOut()).toBe(true);
    } finally {
      setItem.mockRestore();
    }
  });

  it("Reset demo clears the opt-out, so the prompt returns", async () => {
    optOutOfCardPrompt();
    renderApp("/");
    fireEvent.click(await screen.findByRole("button", { name: "Reset demo" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Reset demo" }));
    expect(await screen.findByText("The demo was reset.")).toBeInTheDocument();
    expect(isCardPromptOptedOut()).toBe(false);
    expect(window.localStorage.getItem(CARD_PROMPT_OPT_OUT_KEY)).toBeNull();
    renderAgain("/?view=booking&booking=booking-spa");
    await toCapture(4);
  });

  it("does not affect Entry B or Entry C card creation", async () => {
    optOutOfCardPrompt();
    renderApp("/?view=book-again&booking=booking-spa");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading(FIND_SIMILAR_HEADING);
    renderAgain("/?view=professional&pro=priya");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading(CAPTURE_HEADING);
  });
});

describe("Entry B: Skip · show all available professionals", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it.each([
    ["booking-spa", "Swedish massage", "Priya", ["Anita", "Meena"]],
    ["booking-grooming", "Men's grooming", "Rahul", ["Arjun", "Dev"]],
  ])(
    "%s: previous professional's next slot first, then everyone by rating, unranked",
    async (bookingId, service, name, others) => {
      const router = renderApp(`/?view=book-again&booking=${bookingId}`);
      await heading(service);
      fireEvent.click(
        screen.getByRole("link", { name: "Skip · show all available professionals" }),
      );
      await heading(`Someone like ${name}`);
      expect(router.state.location.search).toEqual({ view: "available", booking: bookingId });
      expect(
        screen.getByText("Showing everyone available. Save a card anytime to see best matches."),
      ).toBeInTheDocument();
      const previous = screen.getByRole("region", { name: `Your previous professional: ${name}` });
      await waitFor(() => expect(previous).toHaveTextContent(/Next available: \S/));
      const rows = within(
        screen.getByRole("region", { name: "Available professionals" }),
      ).getAllByRole("listitem");
      expect(
        rows.map((row) => within(row).getByText(new RegExp(`^(${others.join("|")})$`)).textContent),
      ).toEqual(others);
      expect(screen.queryByText(/preferences match/)).toBeNull();
      expect(screen.queryByRole("textbox")).toBeNull();
      expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
    },
  );

  it("Back returns to the service, where the card flow is unchanged", async () => {
    renderApp("/?view=available&booking=booking-spa");
    await heading("Someone like Priya");
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("Swedish massage");
    fireEvent.click(screen.getByRole("link", { name: "Find someone like Priya" }));
    await heading(FIND_SIMILAR_HEADING);
  });
});
