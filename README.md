# Preference Card (student concept prototype)

> A student concept prototype for the NextLeap case study, imagining a "Preference Card" for a home-services app. **Not affiliated with or endorsed by Urban Company.** Every screen ends with: "Concept prototype · Not affiliated with UC". All bookings, professionals, ratings and availability are synthetic. **Nothing is booked and no payment ever takes place.**

More detail: [User journeys](docs/USER_JOURNEYS.md) · [AI and safety](docs/AI_AND_SAFETY.md) · [Technical architecture and Lovable hosting](docs/TECHNICAL_ARCHITECTURE.md)

## What it is

Customers repeat the same instructions at every visit ("medium pressure", "no scented oil"). The Preference Card captures them once, in the customer's own words, as short chips any professional can follow. When the usual professional is busy, the card is used to suggest similar people.

## The three entry points

Home is headed "Preference Card" with "Tell us how you like it done." and a small note: "These entry points represent different moments in the Urban Company app. They are brought together to make each journey easy to explore." It has three white tiles, each with an icon and a purple **Explore journey →** action, and a visible **Reset demo** below them:

| Entry | Tile                                               | Purpose                                                    |
| ----- | -------------------------------------------------- | ---------------------------------------------------------- |
| A     | After service completion                           | Rate, describe, get a card.                                |
| B     | Book again                                         | Book a service: a previous professional or Best available. |
| C     | Your professionals (tiny "Proposed feature" label) | Book a professional; a card is optional.                   |

### Entry A: after a recent booking

1. **How was your visit?** Swedish massage, Priya, Tuesday 8 December, five stars, Continue.
2. **1–2 stars:** safety screen ("Sorry the visit wasn't right." / "We won't save preferences from this visit." / Back to home). No text box, no AI call, nothing saved.
3. **3–5 stars:** an optional Preference Card invitation, "What did you like about Priya?" / "Tell us what Priya did well.", with **Not now** to leave without a card, and a small **Don't ask me again** link. That stores an opt-out in this browser (in memory if storage is refused), returns Home with a toast, and from then on 3–5 stars go straight back Home with no prompt. 1–2 stars and complaints are unchanged, Entry B and C ignore the opt-out, and Reset demo clears it.
   - Any free text works. The two example phrases are optional shortcuts that only fill the box. **Typed words and tapped examples go through exactly the same real-AI call**: there is no fixed sample card and no separate path for examples.
   - "Build my card" is grey and disabled until there is text, and it submits once.
4. **Real AI extraction** on the server, then validation, then the save.
5. **A separate confirmation screen:** heading "Preference Card saved", the card "Your spa preferences" with its chips (including any "Avoid …" chips), "Preferred professional: Priya" and one **Done** button (back to Home). It appears only after the extraction succeeded and the browser confirmed the save.
   - **New feedback replaces the card.** If the professional already has a card, the new extraction becomes that card's whole preference list (avoid items included): "I prefer light pressure and please avoid scented oils." leaves only Light pressure and Avoid scented oils. The card keeps its id, professional and service, and other professionals' cards are untouched. The old card changes only after extraction succeeded and the browser confirmed the save.
6. Vague words, another service, AI unavailable, a timeout or an invalid AI answer keep the customer on the capture screen with an inline message and their words kept. Nothing is saved.

### Entry B: book again (service-oriented)

**Availability.** Each professional has two or three sample times a day, worked out from the current moment and always shown in **Asia/Kolkata** time, whatever the browser's time zone: only future times (at least 30 minutes ahead) within the next 48 hours, so today's times while any remain, then tomorrow and the day after. Decision screens show only the next available slot; the full choice appears only in the date and time selector. The same times show on every screen and after a refresh. Nothing is booked.

**The date and time selector** (one for every professional, alternatives included): date buttons, that date's times underneath, the next available slot highlighted and labelled "Next available" (never selected for the customer), "Selected: …" only once the customer picks a time, and one **Continue**. Continue opens "Time selected" with the professional, date and time: "Prototype only. No appointment has been booked."

1. **Book again** lists only the services completed before, with their last booking date ("Swedish massage · Last booked Yesterday, 7 December"). No professional names or availability. Kitchen deep clean is not offered anywhere.
2. A service shows **Your previous professional** (name, rating, "Preference Card saved" or "No Preference Card saved", next available slot) and **Best available**: a service-led option with **no professional's name, profile or rating**, only its earliest available time (the earliest across the service's other professionals). **Book best available** opens the date and time selector ("Choose a time", "{service} · Best available") and the usual "Time selected" confirmation ("Service: Best available").
3. **Sunita (available):** **Book with Sunita** is an optional choice beside Best available; both open the selector directly. No Preference Card is asked for.
4. **Priya and Rahul (unavailable):** "{name} isn't available right now." with their next available slot, then, in order:
   1. **Check {name}'s next available slot** → the selector with their next slot highlighted; any other slot can be chosen.
   2. **Find someone like {name}** → "Someone like {name}" (Anita and Meena for Priya; Dev and Arjun for Rahul):
      - **With a Preference Card** (Rahul's is seeded): his three saved preference tiles (Low fade, Beard line-up, Quick service) with a small pencil **Edit card** link to the card, then the matches (Dev 2 of 3, Arjun 1 of 3), each with a genuine "N of M preferences match" count, any preference their profile conflicts with ("Doesn't fit: …"), and their next available slot.
      - **Without a card** (Priya, at the start of the demo): "What did you like about your experience with Priya?" → the existing AI extraction → "Review your Preference Card" (the extracted tiles) → **Save Preference Card** → "Preference Card saved" → **Done** → the matches for the new card. No matches show before the save.
   - **Skip · show all available professionals** (under Find someone like {name}): no card is created; the previous professional's next slot first, then everyone else for the service by rating, with no match counts and the note "Showing everyone available. Save a card anytime to see best matches."
   3. **Book best available** → the selector, with no card needed.

Professional names appear only for the previous professional and in similar-professional matches.

### Entry C: your professionals (professional-oriented)

Your professionals lists Priya · Spa, Rahul · Men's grooming and Sunita · Bathroom cleaning, with "Preference card saved" or "No card yet".

- **Sunita (available):** her screen shows the date and time selector directly ("Choose a date and time", slots, **Continue** → "Time selected"; Back returns to the professional). Below it, an optional **Preference Card**: "You don't need one to book." **Create a Preference Card** opens the existing AI capture ("What did you like about Sunita?"); after "Preference Card saved", **Done** returns to the professional, where the card now shows.
- **Priya and Rahul (unavailable, as in Book again):** "{name} isn't available right now." and their next available slot in one line, then **Choose {name}'s next available slot** (the selector) and **Find someone like {name}** (their saved card → the matches; no card → the AI card creation, save, then the matches).
- **A saved card** shows below, with **Edit card** (inline: change, remove or add chips, then **Save changes** or **Cancel**) and a small bin icon to delete it (also "Delete card" in the editor). Delete asks first, removes only that card, and returns to Your professionals with "No card yet"; a new card can be created.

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

| Situation                                              | What the customer sees                                                                                                                                | Saved?            |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Gateway unreachable, timeout, rate limit, server error | "We couldn't build your card just now. Your words are still here. Please try again." The button reads **Try again**.                                  | No                |
| Malformed or invalid AI answer                         | Same message and Try again.                                                                                                                           | No                |
| AI not set up (no key) or AI credits exhausted         | "AI isn't available for this app right now, so we couldn't build your card. Nothing was saved."                                                       | No                |
| Vague words ("Good experience.", "nice")               | Entry A: "Tell us a little more." (red, inline). Entry B and C: "Tell us a little more. What should the next professional do the same way, or avoid?" | No                |
| Another service                                        | "That sounds like a different service. Tell us about this one."                                                                                       | No                |
| Genuine complaint                                      | Safety screen (not an error)                                                                                                                          | No                |
| Browser storage refuses the write                      | "Your card wasn't saved" with the reason and **Try again**                                                                                            | No, until retried |

## Matching rules and limits

`src/lib/preference-matching.ts` compares each chip with each synthetic professional's tags:

- a tag that matches a preference counts towards the match;
- a tag that contradicts a chip (for example tag "aromatherapy oils" against "Avoid aromatherapy oils") is shown as "Doesn't fit: …";
- "Someone like Priya" shows the other professionals for the service (Anita and Meena), professionals without conflicts first, with honest counts, for example Meena "2 of 2" and Anita "1 of 2" for "I prefer light pressure and please avoid scented oils."

**Limits:**

- one phrase must contain the other, so synonyms ("light" vs "gentle") are not recognised;
- there is no ranking by distance, price or reviews;
- all professionals and slots are synthetic.

## Storage and its limits

- **Where:** cards live in this browser's `localStorage`, under `preference-card:sample-v2`. They survive a refresh.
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
bunx vitest run                              # 416 tests: unit, storage, availability, AI contract, journeys
bunx tsc --noEmit
bunx eslint .
bun run build                                # default build (cloudflare-module preset)
```

**Scripted tests vs live model.** Every automated AI test replaces the gateway call with a **scripted model** (`src/test/scripted-model.ts`, clearly labelled, never imported by the app). These tests prove that the app validates, grounds, routes and saves correctly for those answers. They are **not** evidence of what the live model answers. Live behaviour can only be checked in Lovable Preview or a published app with Lovable AI enabled (see [docs/AI_AND_SAFETY.md](docs/AI_AND_SAFETY.md#live-test-checklist)).

**Screenshots.** Presentation screenshots of saved cards were taken against a production build pointed (with `LOVABLE_AI_GATEWAY_URL`) at a local **scripted** gateway with a placeholder key. They show the real app path (server function → gateway request for `google/gemini-3.1-flash-lite` → validation → save), but the answers were scripted, not the live model's.

### Reset demo

Home has a quiet **Reset demo** control under the three cards. After confirmation it restores the seeded data (Rahul's Men's grooming card; Priya starts with no card), removes created cards, reverts edits, clears unfinished journeys and returns to Home with "The demo was reset." It is never automatic, can be repeated, and leaves only `preference-card:sample-v2` in storage (other `preference-card:` keys, including corruption backups, are removed). Availability is recalculated from the current time.

### Test Entry B with and without a card

- **With a card:** Reset demo, then Book again → Men's grooming ("Preference Card saved") → Find someone like Rahul → his three tiles with a pencil Edit card link, then Dev and Arjun matched to his card.
- **Without a card:** Reset demo, then Book again → Swedish massage ("No Preference Card saved") → Find someone like Priya → "What did you like about your experience with Priya?" → Build my card → Review → Save Preference Card → "Preference Card saved" → Done → Anita and Meena.
- **Choose a time:** Check Priya's next available slot, Book with …, or Choose a time with … → date → time → Continue → "Time selected" (nothing booked).
- **Automated:** `src/test/journeys.test.tsx` ("Entry B", "Entry C", "Deleting a professional's card", "Reset demo") runs at a fixed moment in Kolkata time. There are no test controls in the customer interface.

### Test Sunita's and Rahul's cards

- **Sunita:** Reset demo → Your professionals → Sunita → Create a Preference Card → type, or tap an example → Build my card → "Preference Card saved" → Done → refresh → Sunita → Edit card → change → Save changes.
- **Rahul:** Your professionals → Rahul → Edit card → change, remove or add → Save changes → refresh to confirm.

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
- **Sample availability:** times come from a fixed daily pattern per professional, relative to now and shown in Asia/Kolkata time; Priya is always the unavailable case.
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
