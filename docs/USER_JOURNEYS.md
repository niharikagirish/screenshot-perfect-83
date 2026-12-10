# User journeys

Back to the [README](../README.md).

Every screen has:

- one `<h1>`;
- Back (except Home);
- the one-line footer "Concept prototype · Not affiliated with UC".

All screens live in the home route and are chosen by validated URL search parameters (`view`, `booking`, `category`, `card`, `pro`, `who`, `at`; on the selector and its confirmation, `pro` marks a visit from Your professionals so Back returns there). So a refresh or a shared link reopens the same screen. Screens that need in-memory state, such as capture without a rating or Saving, return safely to the rating or to Home.

## Home

"Preference Card" and "Tell us how you like it done.", a small note that the entry points represent different moments in the Urban Company app, brought together to make each journey easy to explore, then three white tiles, each with an icon and a purple **Explore journey →** link: Entry A, After service completion; Entry B, Book again; Entry C, Your professionals (a tiny "Proposed feature" label under the title). Below them, a quiet **Reset demo** asks "Reset the demo?" and, on confirmation, restores the seeded cards, removes created cards, reverts edits, clears unfinished journeys and returns Home with "The demo was reset."

## A. After a recent booking

| Step | Screen                                         | Detail                                                                                                                                                                                                                                                                                                                             |
| ---- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | How was your visit? (`view=booking`)           | Swedish massage, "Tuesday 8 December · with Priya", five stars, Continue.                                                                                                                                                                                                                                                          |
| 2a   | Safety (1–2 stars)                             | "Sorry the visit wasn't right." / "We won't save preferences from this visit." / Back to home. No text box, no AI call, nothing saved.                                                                                                                                                                                             |
| 2b   | What did you like about Priya? (`view=worked`) | The optional invitation after 3–5 stars: "Tell us what Priya did well.", **Not now** to skip, **Don't ask me again** to opt out of the prompt after ratings (toast; Reset demo clears it), a text box ("Type in your own words"), "Or tap an example:" with two optional phrases. "Build my card" is disabled until there is text. |
| 3    | Building your card… (`view=result`)            | The server function reads the words with the real model.                                                                                                                                                                                                                                                                           |
| 4    | Saving (`view=confirm`)                        | The validated card is saved. If the professional already has a card, the new preferences **replace** its list (same id, professional and service); other cards are untouched. A failed extraction or save leaves the old card as it was.                                                                                           |
| 5    | Preference Card saved (`view=saved`)           | A separate confirmation: the heading "Preference Card saved" (only after this save succeeded), the card "Your spa preferences" with its chips, "Preferred professional: Priya", one **Done** (Home).                                                                                                                               |

Typed words and tapped examples are sent through the same real-AI server function; there is no prepared card.

After Build, the other outcomes:

- **Complaint:** the safety screen.
- **Vague words, another service, AI unavailable, timeout or an invalid AI answer:** back on the capture screen with an inline message under the customer's words, which are kept. Nothing is saved.
- **Browser storage failure:** "Your card wasn't saved", with the reason and Try again.

## B. Book again (service-oriented)

Availability is worked out from the current moment and shown in Asia/Kolkata time: two or three sample times a day per professional, future times only (at least 30 minutes ahead), all within 48 hours, the same on every screen and after a refresh. Decision screens show only the next available slot. Nothing is booked.

| Step | Screen                                                     | Detail                                                                                                                                                                                                                                                                                      |
| ---- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Book again                                                 | Swedish massage, Men's grooming, Bathroom cleaning, each with "Last booked …". No professional names or availability. No Kitchen deep clean.                                                                                                                                                |
| 2    | Swedish massage or Men's grooming                          | "Your previous professional" Priya (or Rahul): "{name} isn't available right now.", "Next available: …", then **Check {name}'s next available slot**, **Find someone like {name}**, and **Book best available**.                                                                            |
| 2r   | Bathroom cleaning                                          | "Your previous professional" Sunita with her next slot and **Book with Sunita**, beside Best available.                                                                                                                                                                                     |
| 2b   | Best available                                             | No professional's name, profile or rating: "Earliest available: …" (the earliest across the service's other professionals) and **Book best available** → "Choose a time" → "Time selected" with "Service: Best available".                                                                  |
| 3    | Choose a time (`view=choose&who=…`)                        | Date buttons, times underneath, the next available slot highlighted as "Next available" (not selected), "Selected: …" only after a choice, one **Continue** (disabled until a time is chosen).                                                                                              |
| 4    | Time selected (`view=appointment&who=…&at=…`)              | Professional, service, date and time. "Prototype only. No appointment has been booked." **Done** (Home). A time that has passed shows "That time is no longer available" with **Choose another time**.                                                                                      |
| 5s   | Skip · show all available professionals (`view=available`) | No card is created. The previous professional's next slot first, then everyone else for the service by rating, with no "x of y match" labels. Note: "Showing everyone available. Save a card anytime to see best matches."                                                                  |
| 5r   | Someone like Rahul (seeded card)                           | Rahul's three saved tiles (Low fade, Beard line-up, Quick service) with a small pencil **Edit card** link to the existing card, then Dev (2 of 3) and Arjun (1 of 3). No new card is created.                                                                                               |
| 5a   | Someone like Priya, with a card (`view=matches`)           | "Matched to your Preference Card.": Anita (3 of 4 preferences match) and Meena (2 of 4) for a saved Priya card, any "Doesn't fit: …" conflicts, next available slot and **Choose a time with …**.                                                                                           |
| 5b   | Find someone like Priya, no card                           | "What did you like about your experience with Priya?" → the existing AI extraction → "Review your Preference Card" with the extracted tiles → **Save Preference Card** → "Preference Card saved" → **Done** → Someone like Priya, with Anita and Meena. Nothing is matched before the save. |

## C. Your professionals (professional-oriented)

| Step | Screen                             | Detail                                                                                                                                                                                                                         |
| ---- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | Your professionals                 | Priya · Spa ("Preference card saved"), Rahul · Men's grooming ("No card yet"), Sunita · Bathroom cleaning ("No card yet").                                                                                                     |
| 2    | Sunita (`view=professional&pro=…`) | "Choose a date and time": the selector right here, with **Continue** → Time selected (Back returns to the professional). Below: "Preference Card (optional)", "You don't need one to book.", **Create a Preference Card**.     |
| 3    | Create a card                      | The AI capture ("What did you like about Sunita?", optional examples) → **Build my card** → "Preference Card saved" → **Done** back to the professional, where the card shows below the selector.                              |
| 4    | Priya or Rahul                     | "Priya isn't available right now." and "Next available: …" in one line, **Choose Priya's next available slot** (selector) and **Find someone like Priya** (her card → Anita and Meena; no card → AI capture, save, then them). |
| 5    | A saved card                       | Below the booking part: "Your spa preferences", chips, **Edit card** (one field per chip, "Remove …", "Add a preference", **Save changes** / **Cancel**) and a bin icon to delete it.                                          |

**Delete:** the bin icon (or "Delete card" in the editor) asks "Delete {name}'s card?" with **Keep card** / **Delete card**. Only that card is removed; the professional shows "No card yet" and a new card can be created.

Nothing is invented for a professional with no card. AI capture and manual editing stay separate.
