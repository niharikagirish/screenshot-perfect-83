# User journeys

Back to the [README](../README.md).

Every screen has:

- one `<h1>`;
- Back (except Home);
- the one-line footer "Concept prototype · Not affiliated with UC".

All screens live in the home route and are chosen by validated URL search parameters (`view`, `booking`, `category`, `card`, `pro`, and the developer-only `avail`). So a refresh or a shared link reopens the same screen. Screens that need in-memory state, such as capture without a rating or Saving, return safely to the rating or to Home.

## Home

"Tell us how you like it done." with exactly three cards: After a recent booking, Book again, Your professionals.

## A. After a recent booking

| Step | Screen                                         | Detail                                                                                                                                                                                               |
| ---- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | How was your visit? (`view=booking`)           | Swedish massage, "Tuesday 8 December · with Priya", five stars, Continue.                                                                                                                            |
| 2a   | Safety (1–3 stars)                             | "Sorry the visit wasn't right." / "We won't save preferences from this visit." / Back to home. No text box, no AI call, nothing saved.                                                               |
| 2b   | What did you like about Priya? (`view=worked`) | "Tell us what Priya did well.", a text box ("Type in your own words"), "Or tap an example:" with two optional phrases. "Build my card" is disabled until there is text.                              |
| 3    | Building your card… (`view=result`)            | The server function reads the words with the real model.                                                                                                                                             |
| 4    | Saving (`view=confirm`)                        | The validated card is saved; it merges into an existing card for the service without duplicates.                                                                                                     |
| 5    | Preference Card saved (`view=saved`)           | A separate confirmation: the heading "Preference Card saved" (only after this save succeeded), the card "Your spa preferences" with its chips, "Preferred professional: Priya", one **Done** (Home). |

Typed words and tapped examples are sent through the same real-AI server function; there is no prepared card.

After Build, the other outcomes:

- **Complaint:** the safety screen.
- **Vague words, another service, AI unavailable, timeout or an invalid AI answer:** back on the capture screen with an inline message under the customer's words, which are kept. Nothing is saved.
- **Browser storage failure:** "Your card wasn't saved", with the reason and Try again.

## B. Book again

| Step | Screen                                                  | Detail                                                                                                                                                                                                                                                                                                        |
| ---- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Book again                                              | Swedish massage · Priya; Men's grooming · Rahul; Bathroom cleaning · Sunita; Kitchen deep clean.                                                                                                                                                                                                              |
| 2    | Swedish massage (`view=book-again&booking=booking-spa`) | "Priya · Tuesday 8 December", "Priya isn't available this Saturday.", "Next free: Monday 14 December · 10:00 AM", then **Wait for Priya** and **Find someone like Priya**. No customer-facing switch.                                                                                                         |
| 3w   | Priya's next available slot (`view=wait`)               | Swedish massage with Priya, Monday 14 December · 10:00 AM. "Prototype selection only. Nothing has been booked, and this slot is sample data." **Done** (Home).                                                                                                                                                |
| 3a   | Find someone like Priya, card exists                    | Straight to Your options.                                                                                                                                                                                                                                                                                     |
| 3b   | Find someone like Priya, no card                        | The Entry A capture component about Priya (no rating) → real AI → "Preference Card saved" → **Done** → Your options.                                                                                                                                                                                          |
| 4    | Your options (`view=matches`)                           | Priya as "Your preferred professional": rating, "Unavailable Saturday · next free Monday 14 December · 10:00 AM", **Wait for Priya**. Then "Or someone like Priya": up to two alternatives with rating, "N of M preferences match", next free slot and **Choose** (a prototype selection; nothing is booked). |

**Developer-only:** `&avail=available` shows the "available" view: "Priya is available · Saturday 12 December · 10:00 AM", her card, "Continue with Priya" (returns Home) and "Sample availability · Nothing is booked." Nothing links to it.

## C. Your professionals

| Step | Screen             | Detail                                                                                                                                                                                                                                                                                                                                                                                |
| ---- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Your professionals | Priya · Spa ("Preference card saved"), Rahul · Men's grooming ("No card yet"), Sunita · Bathroom cleaning ("No card yet").                                                                                                                                                                                                                                                            |
| 2    | Priya              | "Your spa preferences", chips, preferred professional, **Find similar** (to Your options) and **Edit card**.                                                                                                                                                                                                                                                                          |
| 3    | Editing            | One field per chip ("Preference 1…"), "Remove …" bin buttons, "Add a preference" with **Add**, **Save changes** and **Cancel**. Then "Changes saved".                                                                                                                                                                                                                                 |
| 4    | Sunita (no card)   | Straight into the capture screen: "What did you like about Sunita?" / "Tell us what Sunita did well.", empty, with two optional examples ("Clean bathroom surfaces thoroughly.", "Avoid strongly scented cleaning products."). **Build my card** → real AI → "Preference Card saved" with "Preferred professional: Sunita" → **Done** (Your professionals). Rahul works the same way. |
| 5    | Sunita, afterwards | Her card opens with the same editor and styling as Priya's.                                                                                                                                                                                                                                                                                                                           |

Nothing is invented for a professional with no card. AI capture and manual editing stay separate.
