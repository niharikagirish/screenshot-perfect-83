# User journeys

Back to the [README](../README.md).

Every screen has:

- one `<h1>`;
- Back (except Home);
- the one-line footer "Concept prototype · Not affiliated with UC".

All screens live in the home route and are chosen by validated URL search parameters (`view`, `booking`, `category`, `card`, `pro`, `who`, `at`). So a refresh or a shared link reopens the same screen. Screens that need in-memory state, such as capture without a rating or Saving, return safely to the rating or to Home.

## Home

"Tell us how you like it done." with exactly three cards: After a recent booking, Book again, Your professionals. Below them, a quiet **Reset demo** asks "Reset the demo?" and, on confirmation, restores the seeded cards, removes created cards, reverts edits, clears unfinished journeys and returns Home with "The demo was reset."

## A. After a recent booking

| Step | Screen                                         | Detail                                                                                                                                                                                                                                   |
| ---- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | How was your visit? (`view=booking`)           | Swedish massage, "Tuesday 8 December · with Priya", five stars, Continue.                                                                                                                                                                |
| 2a   | Safety (1–3 stars)                             | "Sorry the visit wasn't right." / "We won't save preferences from this visit." / Back to home. No text box, no AI call, nothing saved.                                                                                                   |
| 2b   | What did you like about Priya? (`view=worked`) | "Tell us what Priya did well.", a text box ("Type in your own words"), "Or tap an example:" with two optional phrases. "Build my card" is disabled until there is text.                                                                  |
| 3    | Building your card… (`view=result`)            | The server function reads the words with the real model.                                                                                                                                                                                 |
| 4    | Saving (`view=confirm`)                        | The validated card is saved. If the professional already has a card, the new preferences **replace** its list (same id, professional and service); other cards are untouched. A failed extraction or save leaves the old card as it was. |
| 5    | Preference Card saved (`view=saved`)           | A separate confirmation: the heading "Preference Card saved" (only after this save succeeded), the card "Your spa preferences" with its chips, "Preferred professional: Priya", one **Done** (Home).                                     |

Typed words and tapped examples are sent through the same real-AI server function; there is no prepared card.

After Build, the other outcomes:

- **Complaint:** the safety screen.
- **Vague words, another service, AI unavailable, timeout or an invalid AI answer:** back on the capture screen with an inline message under the customer's words, which are kept. Nothing is saved.
- **Browser storage failure:** "Your card wasn't saved", with the reason and Try again.

## B. Book again

Sample times are worked out in the browser from its local clock and time zone: two or three a day per professional, future times only (at least 30 minutes ahead), all within 48 hours. They are the same on every screen and after a refresh. Nothing is booked.

| Step | Screen                                                  | Detail                                                                                                                                                                                                                            |
| ---- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Book again                                              | Swedish massage · Priya; Men's grooming · Rahul; Bathroom cleaning · Sunita, each with "Last visit …" and "Next free: …". No Kitchen deep clean.                                                                                  |
| 2    | Swedish massage (`view=book-again&booking=booking-spa`) | "Priya isn't available at your selected time.", "Your selected time: … 10:00 AM", "Earliest available" and "Other sample times", then **Choose Priya's next available slot** and **Find someone like Priya**.                     |
| 2r   | Rahul or Sunita                                         | "{name} is available", earliest and other times. With a card: the card and **Continue with {name}**. Without: "No Preference Card for {name} yet.", **Continue with {name}** and **Create a Preference Card**.                    |
| 3    | Choose a time (`view=choose&who=…`)                     | Date buttons, times underneath, the earliest marked "Earliest available", "Selected: …", one **Continue** (disabled until a time is chosen). Nothing is preselected.                                                              |
| 4    | Time selected (`view=appointment&who=…&at=…`)           | Professional, service, date and time. "Prototype only. No appointment has been booked, and this is a sample time." **Done** (Home). A time that has passed shows "That time is no longer available" with **Choose another time**. |
| 5a   | Your options, with a card (`view=matches`)              | Priya as "Your preferred professional" with her next time and **Choose a time with Priya**. Then "Or someone like Priya": up to two alternatives with rating, "N of M preferences match" and earliest time.                       |
| 5b   | Your options, no card                                   | Priya first, then "Other spa professionals": "Based on the service only…", no match counts and no invented preferences, with a link to create a Preference Card.                                                                  |

## C. Your professionals

| Step | Screen             | Detail                                                                                                                                                                                                                                                                                                                                                                                |
| ---- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Your professionals | Priya · Spa ("Preference card saved"), Rahul · Men's grooming ("No card yet"), Sunita · Bathroom cleaning ("No card yet").                                                                                                                                                                                                                                                            |
| 2    | Priya              | "Your spa preferences", chips, preferred professional, **Book again** and **Edit card**, with a bin icon to delete the card.                                                                                                                                                                                                                                                          |
| 3    | Editing            | One field per chip ("Preference 1…"), "Remove …" bin buttons, "Add a preference" with **Add**, **Save changes** and **Cancel**. Then "Changes saved".                                                                                                                                                                                                                                 |
| 4    | Sunita (no card)   | Straight into the capture screen: "What did you like about Sunita?" / "Tell us what Sunita did well.", empty, with two optional examples ("Clean bathroom surfaces thoroughly.", "Avoid strongly scented cleaning products."). **Build my card** → real AI → "Preference Card saved" with "Preferred professional: Sunita" → **Done** (Your professionals). Rahul works the same way. |
| 5    | Sunita, afterwards | Her card opens with the same editor and styling as Priya's.                                                                                                                                                                                                                                                                                                                           |

**Delete:** the bin icon (or "Delete card" in the editor) asks "Delete {name}'s card?" with **Keep card** / **Delete card**. Only that card is removed; the professional shows "No card yet" and a new card can be created.

Nothing is invented for a professional with no card. AI capture and manual editing stay separate.
