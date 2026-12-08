# Preference Card (student concept prototype)

> A student concept prototype for the NextLeap case study, imagining a "Preference Card" for a home-services app. **Not affiliated with or endorsed by Urban Company.** Every screen ends with: "Concept prototype · Not affiliated with UC". All bookings, professionals, ratings and availability are synthetic. **Nothing is booked and no payment ever takes place.**

More detail: [User journeys](docs/USER_JOURNEYS.md) · [AI and safety](docs/AI_AND_SAFETY.md) · [Technical architecture and Lovable hosting](docs/TECHNICAL_ARCHITECTURE.md)

## What it is

Customers repeat the same instructions at every visit ("medium pressure", "no scented oil"). The Preference Card captures them once, in the customer's own words, as short chips any professional can follow. When the usual professional is busy, the card is used to suggest similar people.

## The three entry points

Home ("Tell us how you like it done.") has exactly three cards:

| Entry | Card                                                                | Purpose                                       |
| ----- | ------------------------------------------------------------------- | --------------------------------------------- |
| A     | After a recent booking · "Rate your visit and save what you liked." | Rate, describe, get a card.                   |
| B     | Book again · "Find someone who'll do it your way."                  | Pick a time, or find someone like Priya.      |
| C     | Your professionals · "See who has a Preference Card."               | See, edit or create each professional's card. |

### Entry A: after a recent booking

1. **How was your visit?** Swedish massage, Priya, Tuesday 8 December, five stars, Continue.
2. **1–3 stars:** safety screen ("Sorry the visit wasn't right." / "We won't save preferences from this visit." / Back to home). No text box, no AI call, nothing saved.
3. **4–5 stars:** "What did you like about Priya?"
   - Any free text works. The two example phrases are optional shortcuts that only fill the box. **Typed words and tapped examples go through exactly the same real-AI call**: there is no fixed sample card and no separate path for examples.
   - "Build my card" is grey and disabled until there is text, and it submits once.
4. **Real AI extraction** on the server, then validation, then the save.
5. **A separate confirmation screen:** heading "Preference Card saved", the card "Your spa preferences" with its chips (including any "Avoid …" chips), "Preferred professional: Priya" and one **Done** button (back to Home). It appears only after the extraction succeeded and the browser confirmed the save.
   - **New feedback replaces the card.** If the professional already has a card, the new extraction becomes that card's whole preference list (avoid items included): "I prefer light pressure and please avoid scented oils." leaves only Light pressure and Avoid scented oils. The card keeps its id, professional and service, and other professionals' cards are untouched. The old card changes only after extraction succeeded and the browser confirmed the save.
6. Vague words, another service, AI unavailable, a timeout or an invalid AI answer keep the customer on the capture screen with an inline message and their words kept. Nothing is saved.

### Entry B: book again

Book again lists Priya (Swedish massage), Rahul (Men's grooming) and Sunita (Bathroom cleaning), each with "Last visit …" and "Next free: …". Kitchen deep clean is not offered anywhere.

**Sample availability.** Each professional has two or three sample times a day. Times are worked out in the browser from its local clock and time zone (no fixed dates): only future times (at least 30 minutes ahead) within the next 48 hours, so today's times while any remain, then tomorrow and the day after. The same times show on every screen and after a refresh. Nothing is booked.

**Choosing a time** (one selector for every professional, alternatives included): date buttons, the times for that date underneath, the earliest marked "Earliest available", the selection shown, and one **Continue**. Nothing is preselected. Continue opens "Time selected" with the professional, date and time, and says no appointment has been booked.

1. **Swedish massage · Priya:** "Priya isn't available at your selected time." (the sample's usual 10:00 AM, which Priya never has), her earliest available time and her other times within 48 hours. Two actions:
   - **Choose Priya's next available slot** → the time selector → "Time selected".
   - **Find someone like Priya** → Your options:
     - **With a Preference Card** (Priya's is seeded): Priya first as **your preferred professional** with her next time (never shown as an error), then "Or someone like Priya": up to two alternatives with ratings, "N of M preferences match" and their earliest time.
     - **Without a card:** "Other spa professionals", clearly labelled as based on the service only, with no match counts and no invented preferences, plus a link to create a card.
2. **Rahul or Sunita (available):** "{name} is available", the earliest time and other times. If the professional has a card it is shown with **Continue with {name}** (no new card asked for); otherwise "No Preference Card for {name} yet." with Continue and **Create a Preference Card**. After a delete or Reset demo the no-card view shows again.

### Entry C: your professionals

- **Each professional with a card** ("Preference card saved"): **Book again**, **Edit card** and a small bin icon to delete the card (also "Delete card" inside the editor). Delete asks for confirmation, removes only that card and returns the professional to "No card yet", ready for a new card.
- **Priya · Spa** ("Preference card saved"): her card with **Book again** and **Edit card**. Editing is inline: change, remove (bin button) or add chips, then **Save changes** or **Cancel**. Changes persist.
- **Sunita · Bathroom cleaning** ("No card yet"), the presentation walkthrough:
  1. Select Sunita. Card creation starts directly: "What did you like about Sunita?" / "Tell us what Sunita did well.", with an empty text box.
  2. Type freely, or tap an optional example: "Clean bathroom surfaces thoroughly." or "Avoid strongly scented cleaning products." (illustrative phrases, not facts about Sunita).
  3. **Build my card** → real AI → the separate confirmation: "Preference Card saved", "Your bathroom cleaning preferences", the chips, "Preferred professional: Sunita", **Done** (back to Your professionals, where she now shows "Preference card saved").
  - There is no Find similar or Edit card step in this walkthrough. Afterwards her card opens with the **same editor and styling as Priya's**.
- **Rahul · Men's grooming** ("No card yet"): the same capture journey, about Rahul. Nothing is invented for him.

AI capture (free text → AI → card) and manual editing (Edit card on a saved card) stay separate.

## Real AI (Lovable AI Gateway)

- **Provider:** Lovable's built-in AI Gateway through `@lovable.dev/ai-gateway`, using the Lovable-managed `LOVABLE_API_KEY`. No Google account or key of your own.
- **Model:** `google/gemini-3.1-flash-lite`: the lowest-cost fast text model in this workspace's gateway catalogue, and not deprecated. Settings: temperature 0, strict JSON schema, 20-second timeout.
- **Where it runs:** only on the server, in a TanStack Start server function (`src/lib/extract-preferences.functions.ts` → `src/lib/ai/gateway.server.ts`).
- **The key stays on the server:** a scan of the build output found no trace of the key, the gateway code or the prompt in the browser bundle.
- **The answer is never trusted as is:**
  - it must match the Zod schema;
  - every chip must quote the customer exactly;
  - "avoid" chips need negating words in the same clause;
  - complaints are caught locally before the model is called, and by the model's own flag after.
- **No fallback:** there is no demo mode and no sample card. Without the key, the customer sees an inline message and nothing is saved.

**Live verification status:** the live model **has not been called from this repository's environment**, because no `LOVABLE_API_KEY` is available here. The project owner reports that extraction gives appropriate preferences in Lovable Preview. All AI tests use a scripted model. See "Testing" below and [docs/AI_AND_SAFETY.md](docs/AI_AND_SAFETY.md).

## Failure and retry behaviour

Errors are shown inline on the capture screen, under the customer's words, which are kept:

| Situation                                              | What the customer sees                                                                                               | Saved?            |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Gateway unreachable, timeout, rate limit, server error | "We couldn't build your card just now. Your words are still here. Please try again." The button reads **Try again**. | No                |
| Malformed or invalid AI answer                         | Same message and Try again.                                                                                          | No                |
| AI not set up (no key) or AI credits exhausted         | "AI isn't available for this app right now, so we couldn't build your card. Nothing was saved."                      | No                |
| Vague words ("Good experience.")                       | "Tell us a little more. What should the next professional do the same way, or avoid?"                                | No                |
| Another service                                        | "That sounds like a different service. Tell us about this one."                                                      | No                |
| Genuine complaint                                      | Safety screen (not an error)                                                                                         | No                |
| Browser storage refuses the write                      | "Your card wasn't saved" with the reason and **Try again**                                                           | No, until retried |

## Matching rules and limits

`src/lib/preference-matching.ts` compares each chip with each synthetic professional's tags:

- a tag that matches a preference counts towards the match;
- a professional whose tag contradicts an "Avoid …" chip (for example tag "strong pressure" against "Avoid strong pressure") is excluded;
- up to two alternatives are shown, with honest counts.

**Limits:**

- one phrase must contain the other, so synonyms ("light" vs "gentle") are not recognised;
- there is no ranking by distance, price or reviews;
- all professionals and slots are synthetic.

## Storage and its limits

- **Where:** cards live in this browser's `localStorage`, under `preference-card:sample-v1`. They survive a refresh.
- **Validation:** each item is checked when it is read.
- **Corruption:** unreadable data is backed up under `preference-card:corrupted-backup:*` before a reset that the customer confirms.
- **Duplicates:** saving into a service that already has a card adds only new chips, and the same chip text is never shown twice.
- **No silent overwrites:** an edit is refused if the card changed in another tab.
- **Limits:**
  - one browser and one device only;
  - clearing site data deletes the cards;
  - no account and no server-side copy.

## Synthetic data

`src/data/sample.ts` holds every booking, professional, rating, slot and Priya's starting Spa card. `src/data/example-phrases.ts` holds the optional example phrases: text only, never prepared answers.

## Testing

```sh
bun install --frozen-lockfile
bunx vite dev --host 127.0.0.1 --port 8080   # http://127.0.0.1:8080
bunx vitest run                              # 407 tests: unit, storage, availability, AI contract, journeys
bunx tsc --noEmit
bunx eslint .
bun run build                                # default build (cloudflare-module preset)
```

**Scripted tests vs live model.** Every automated AI test replaces the gateway call with a **scripted model** (`src/test/scripted-model.ts`, clearly labelled, never imported by the app). These tests prove that the app validates, grounds, routes and saves correctly for those answers. They are **not** evidence of what the live model answers. Live behaviour can only be checked in Lovable Preview or a published app with Lovable AI enabled (see [docs/AI_AND_SAFETY.md](docs/AI_AND_SAFETY.md#live-test-checklist)).

**Screenshots.** Presentation screenshots of saved cards were taken against a production build pointed (with `LOVABLE_AI_GATEWAY_URL`) at a local **scripted** gateway with a placeholder key. They show the real app path (server function → gateway request for `google/gemini-3.1-flash-lite` → validation → save), but the answers were scripted, not the live model's.

### Reset demo

Home has a quiet **Reset demo** control under the three cards. After confirmation it restores the seeded data (Priya's Spa card), removes created cards, reverts edits, clears unfinished journeys and returns to Home with "The demo was reset." It is never automatic, can be repeated, and leaves only `preference-card:sample-v1` in storage (other `preference-card:` keys, including corruption backups, are removed). Availability is recalculated from the current time.

### Test Entry B with and without a card

- **With a card:** Reset demo, then Book again → Swedish massage · Priya → Find someone like Priya → Your options (matched to the card).
- **Without a card:** Your professionals → Priya → delete her card, then repeat: Your options shows service-based alternatives with no match counts.
- **Choose a time:** "Choose Priya's next available slot", or "Choose a time with …" on any option → date → time → Continue → "Time selected" (nothing booked).
- **Automated:** `src/test/journeys.test.tsx` ("Entry B: book again", "Deleting a professional's card", "Reset demo") runs with a fixed clock. There are no test controls in the customer interface.

### Test Sunita's and Priya's cards

- **Sunita:** reset storage → Your professionals → Sunita → type, or tap an example → Build my card → "Preference Card saved" → Done → refresh → Sunita → Edit card → change → Save changes. To run it again, reset storage.
- **Priya:** Your professionals → Priya → Edit card → change, remove or add → Save changes → refresh to confirm.

## Lovable hosting

Summary; details are in [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md).

- **Host:** Lovable Preview and **Publish**. Lovable builds the app with its own `@lovable.dev/vite-tanstack-config`, inside its build environment (`LOVABLE_SANDBOX=1`).
- **Output:** a `dist/` folder, with `dist/client` (static) and `dist/server` (the TanStack Start server, including the server functions).
- **Presets:** Lovable chooses between its two supported presets, `cloudflare-module` and `lovable-fetch-bundle`. Both were built locally with Lovable's settings.
  - The fetch-bundle build was run and driven in a browser: SSR, deep links, refresh, browser storage and the extraction server function all worked.
- **What changed for hosting:** nothing was needed. The app has no Cloudflare-only code, and no Supabase edge function is needed.
- **Secrets:** `LOVABLE_API_KEY` is provided by Lovable when Lovable AI is enabled. It is never in the repo or in a `VITE_` variable.

## Known limitations

- **Live AI:** the project owner reports that extraction works in Lovable Preview; it has not been called from this repository's environment (no key here), and no live results are recorded in the repo.
- **Matching:** no synonyms, Hindi or Hinglish.
- **Complaint rules:** a fixed rule set plus the model's flag, so some cases may be missed or over-flagged.
- **Edited and created chips:** stored as typed, with no AI check.
- **Browser-only storage:** no sign-in, no server store, no rate limiting.
- **Sample availability:** times come from a fixed daily pattern per professional, shifted to the browser's clock; the "selected time" Priya misses is the sample's usual 10:00 AM.
- **Kitchen cleaning:** no longer offered to customers, but still a category in the AI contract.
- **Nothing real is booked:** no booking, payment, messaging or support handoff.

## Future iterations

- Record live-model results for the test inputs.
- Synonym-aware matching that still respects "avoid".
- Real availability and booking handoff.
- Voice input and Hindi/Hinglish.
- Accounts, a server store and rate limiting.
- A support route for genuine complaints.

---

This project is connected to [Lovable](https://lovable.dev). See `AGENTS.md` for what Lovable manages. Roadmap: [roadmap.md](roadmap.md).
