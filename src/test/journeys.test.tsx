import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { examplesFor } from "@/data/example-phrases";
import { INITIAL_PREFERENCE_CARDS, type PreferenceCard } from "@/data/sample";
import { STORAGE_KEY, loadPreferenceCards } from "@/lib/preference-storage";

import { modelExtract, renderApp, scriptedExtract } from "./render-app";
import { failingModel, scriptedAnswer } from "./scripted-model";

// These journeys use a SCRIPTED model (src/test/scripted-model.ts) in place of the live
// AI Gateway; every rule after the model runs for real. They are not live-AI evidence.
vi.mock("@/lib/extract-preferences.functions", () => ({ extractPreferences: vi.fn() }));

const HOME = "Tell us how you like it done.";
const CAPTURE_HEADING = "What did you like about Priya?";
const SAVED_TEXT = "Preference Card saved";
const NEEDS_DETAIL =
  "Tell us a little more. What should the next professional do the same way, or avoid?";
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

  it("shows the service, professional and date, then sends 1–3 stars straight to safety", async () => {
    const extract = vi.fn(scriptedExtract);
    renderApp("/?view=booking&booking=booking-spa", extract);
    await heading("How was your visit?");
    expect(screen.getByText("Swedish massage")).toBeInTheDocument();
    expect(screen.getByText("Tuesday 8 December · with Priya")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "3 out of 5 stars" }));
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
    ]);
    expect(buildButton()).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: `Use the example: ${SPA_EXAMPLE}` }));
    expect(box).toHaveValue(SPA_EXAMPLE);
    expect(buildButton()).toBeEnabled();
    fireEvent.click(buildButton());

    // One combined screen: saved, the card, and Done.
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    await heading("Your spa preferences");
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
    expect(screen.getByRole("link", { name: "Done" })).toBeInTheDocument();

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

describe("Saving into an existing card", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("adds to the sample Spa card without removing or replacing anything", async () => {
    const sample = at(INITIAL_PREFERENCE_CARDS, 0);
    const extra = { id: "pref-own", label: "Quiet room", quote: "", source: "customer" as const };
    const partial = { ...sample, preferences: [...sample.preferences.slice(0, 2), extra] };
    storeCards([partial]);

    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    tapExampleAndBuild();
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();

    const cards = storedCards();
    expect(cards).toHaveLength(1);
    const merged = at(cards, 0);
    expect(merged.id).toBe(sample.id);
    for (const existing of partial.preferences) expect(merged.preferences).toContainEqual(existing);
    expect(merged.preferences.map((item) => item.label)).toEqual([
      "Medium pressure",
      "Fragrance-free oil",
      "Quiet room",
      "Feet first",
      "Swedish technique",
    ]);
  });

  it("does not add the same preferences twice", async () => {
    renderApp("/?view=booking&booking=booking-spa");
    await toCapture();
    tapExampleAndBuild();
    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(chipsOf("Your spa preferences")).toHaveLength(4);
    expect(at(storedCards(), 0).preferences).toEqual(at(INITIAL_PREFERENCE_CARDS, 0).preferences);
  });
});

describe("Entry B: book again", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("lists past bookings and, with Priya unavailable, reuses her card for Your options", async () => {
    renderApp("/?view=book-again");
    await heading("Book again");
    expect(screen.getByRole("link", { name: /Swedish massage · Priya/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Men's grooming · Rahul/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Bathroom cleaning · Sunita/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Kitchen deep clean/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: /Swedish massage · Priya/ }));

    await heading("Swedish massage");
    expect(screen.getByText("Priya isn't available this Saturday.")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));

    await heading("Your options");
    expect(screen.getByText("Priya isn't available this Saturday.")).toBeInTheDocument();
    expect(screen.getByText(/Next free:/)).toHaveTextContent(
      "Next free: Monday 14 December · 10:00 AM",
    );
    const matches = screen.getByRole("region", { name: "Matching professionals" });
    const rows = within(matches).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row).toHaveTextContent(/\d of 4 preferences match/);
      expect(row).toHaveTextContent(/Free/);
      expect(row).toHaveTextContent(/out of 5/);
    }
    expect(within(matches).queryByText("Priya")).toBeNull();
    expect(screen.getByText("Sample professionals · Nothing is booked.")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).toBeNull();

    // Back returns to the booking the customer came from.
    fireEvent.click(screen.getByRole("link", { name: /^Back/ }));
    await heading("Swedish massage");
  });

  it("shows customers no availability switch; a developer URL previews Priya as available", async () => {
    renderApp("/?view=book-again&booking=booking-spa");
    await heading("Swedish massage");
    expect(screen.getByText("Priya isn't available this Saturday.")).toBeInTheDocument();
    expect(screen.queryByText(/Prototype test/)).toBeNull();
    expect(screen.queryByRole("group")).toBeNull();
    expect(screen.queryByRole("link", { name: "Available" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Continue with Priya" })).toBeNull();

    document.body.innerHTML = "";
    renderApp("/?view=book-again&booking=booking-spa&avail=available");
    await screen.findByText("Priya is available");
    expect(screen.getByText("Saturday 12 December")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Your spa preferences" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue with Priya" })).toBeInTheDocument();
    expect(screen.getByText("Sample availability · Nothing is booked.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Find someone like Priya" })).toBeNull();
  });

  it("with no card, captures what you liked, saves it, then shows Your options", async () => {
    emptyStorage();
    renderApp("/?view=book-again&booking=booking-spa");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading(CAPTURE_HEADING);
    expect(screen.queryByRole("radio")).toBeNull();
    // Vague words first: asked for more, nothing saved, still on the capture screen.
    writeAndBuild("Good experience.");
    expect(await screen.findByText(NEEDS_DETAIL)).toBeInTheDocument();
    expect(storedCards()).toHaveLength(0);
    tapExampleAndBuild();

    expect(await screen.findByText(SAVED_TEXT)).toBeInTheDocument();
    expect(screen.getByText(/Preferred professional:/)).toHaveTextContent("Priya");
    expect(storedCards()).toHaveLength(1);
    fireEvent.click(screen.getByRole("link", { name: "See your options" }));
    await heading("Your options");
    expect(screen.getByText(/Next free:/)).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Matching professionals" })).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(2);
  });

  it("works without a professional", async () => {
    renderApp("/?view=book-again&booking=booking-kitchen");
    await heading("Kitchen deep clean");
    expect(screen.queryByRole("group")).toBeNull();
    fireEvent.click(await screen.findByRole("link", { name: "Find a professional" }));
    await heading("How do you like your kitchen deep clean?");
  });

  it("ignores an unknown availability value", async () => {
    renderApp("/?view=book-again&booking=booking-spa&avail=maybe");
    await heading("Swedish massage");
    expect(screen.getByText("Priya isn't available this Saturday.")).toBeInTheDocument();
  });

  it("supports browser Back", async () => {
    const router = renderApp("/?view=book-again");
    fireEvent.click(await screen.findByRole("link", { name: /Swedish massage/ }));
    await heading("Swedish massage");
    fireEvent.click(await screen.findByRole("link", { name: "Find someone like Priya" }));
    await heading("Your options");
    router.history.back();
    await heading("Swedish massage");
    router.history.back();
    await heading("Book again");
  });
});

describe("Entry C: your professionals", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("lists who has a card, opens Priya's, finds similar, and goes back correctly", async () => {
    renderApp("/?view=professionals");
    await heading("Your professionals");
    const priya = await screen.findByRole("link", { name: /Priya · Spa/ });
    expect(priya).toHaveTextContent("Preference card saved");
    expect(screen.getByRole("link", { name: /Rahul · Men's grooming/ })).toHaveTextContent(
      "No card yet",
    );
    expect(screen.getByRole("link", { name: /Sunita · Bathroom cleaning/ })).toHaveTextContent(
      "No card yet",
    );

    fireEvent.click(priya);
    await heading("Your spa preferences");
    expect(screen.getByRole("button", { name: "Edit card" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Find similar" }));
    await heading("Your options");
    expect(
      within(screen.getByRole("region", { name: "Matching professionals" })).getAllByRole(
        "listitem",
      ).length,
    ).toBeLessThanOrEqual(2);
    fireEvent.click(screen.getByRole("link", { name: "Back to Professional" }));
    await heading("Your spa preferences");
    fireEvent.click(screen.getByRole("link", { name: "Back to Your professionals" }));
    await heading("Your professionals");

    fireEvent.click(await screen.findByRole("link", { name: /Rahul · Men's grooming/ }));
    // Straight into an empty editor: no read-only preview, no capture screen.
    await heading("Your men's grooming preferences");
    expect(screen.getByText("No card yet")).toBeInTheDocument();
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Add a preference" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Preference 1" })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Back to Your professionals" }));
    await heading("Your professionals");
  });

  it("edits Priya's card inline: change, remove and add, then save explicitly", async () => {
    renderApp("/?view=professional&pro=priya");
    await heading("Your spa preferences");
    fireEvent.click(screen.getByRole("button", { name: "Edit card" }));

    const first = screen.getByRole("textbox", { name: "Preference 1" });
    expect(first).toHaveValue("Medium pressure");
    fireEvent.change(first, { target: { value: "Light pressure" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove Swedish technique" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Add a preference" }), {
      target: { value: "Avoid strong pressure" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    // Nothing is saved until the customer says so.
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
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
    const sample = at(INITIAL_PREFERENCE_CARDS, 0);
    expect(edited.id).toBe(sample.id);
    expect(edited.preferredProfessional).toEqual({ id: "priya", name: "Priya" });
    // Unchanged items keep the customer's original words; edits are the customer's own.
    expect(edited.preferences[1]).toEqual(sample.preferences[1]);
    expect(edited.preferences[0]).toMatchObject({ label: "Light pressure", source: "customer" });
    expect(edited.preferences[3]).toMatchObject({ label: "Avoid strong pressure", avoid: true });
  });

  it("leaves the card as it was on Cancel, and won't save an empty card", async () => {
    renderApp("/?view=professional&pro=priya");
    await heading("Your spa preferences");
    fireEvent.click(screen.getByRole("button", { name: "Edit card" }));
    for (const name of ["Medium pressure", "Fragrance-free oil", "Feet first", "Swedish technique"])
      fireEvent.click(screen.getByRole("button", { name: `Remove ${name}` }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Keep at least one preference on the card.")).toBeVisible();
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(chipsOf("Your spa preferences")).toHaveLength(4);
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
  });

  it("creates Rahul's card in the empty editor, keeps it after a refresh, and edits it", async () => {
    renderApp("/?view=professional&pro=rahul");
    await heading("Your men's grooming preferences");
    const add = screen.getByRole("textbox", { name: "Add a preference" });
    // An empty card can't be saved.
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Add at least one preference.")).toBeVisible();
    for (const label of ["Short on the sides", "Beard trim", "Avoid hair gel"]) {
      fireEvent.change(add, { target: { value: label } });
      fireEvent.click(screen.getByRole("button", { name: "Add" }));
    }
    fireEvent.change(screen.getByRole("textbox", { name: "Preference 2" }), {
      target: { value: "Sharp beard line" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Remove Short on the sides" }));
    expect(storedCards().find((card) => card.category === "Men's grooming")).toBeUndefined();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Card saved")).toBeInTheDocument();
    expect(chipsOf("Your men's grooming preferences")).toEqual([
      "Sharp beard line",
      "Avoid hair gel",
    ]);
    const rahul = storedCards().find((card) => card.category === "Men's grooming");
    expect(rahul?.preferredProfessional).toEqual({ id: "rahul", name: "Rahul" });
    expect(
      rahul?.preferences.map((item) => [item.label, item.source, item.avoid === true]),
    ).toEqual([
      ["Sharp beard line", "customer", false],
      ["Avoid hair gel", "customer", true],
    ]);
    expect(storedCards()).toHaveLength(2);

    // After a refresh the card is still there, and can be edited.
    document.body.innerHTML = "";
    renderApp("/?view=professionals");
    expect(await screen.findByRole("link", { name: /Rahul · Men's grooming/ })).toHaveTextContent(
      "Preference card saved",
    );
    fireEvent.click(screen.getByRole("link", { name: /Rahul · Men's grooming/ }));
    await heading("Your men's grooming preferences");
    fireEvent.click(screen.getByRole("button", { name: "Edit card" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Add a preference" }), {
      target: { value: "Hot towel" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(chipsOf("Your men's grooming preferences")).toEqual([
      "Sharp beard line",
      "Avoid hair gel",
      "Hot towel",
    ]);
    expect(storedCards()).toHaveLength(2);
  });

  it("shows Sunita with no card and invents nothing; Cancel creates nothing", async () => {
    renderApp("/?view=professional&pro=sunita");
    await heading("Your bathroom cleaning preferences");
    expect(screen.getByText("No card yet")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Your preferences" })).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: "Add a preference" }), {
      target: { value: "Unscented products" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await heading("Your professionals");
    expect(storedCards()).toEqual(INITIAL_PREFERENCE_CARDS);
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
