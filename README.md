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
| B     | Book again · "Find someone who'll do it your way."                  | Priya isn't free: find someone like her.      |
| C     | Your professionals · "See who has a Preference Card."               | See, edit or create each professional's card. |

### Entry A: after a recent booking

1. **How was your visit?** Swedish massage, Priya, Tuesday 8 December, five stars, Continue.
2. **1–3 stars:** safety screen ("Sorry the visit wasn't right." / "We won't save preferences from this visit." / Back to home). No text box, no AI call, nothing saved.
3. **4–5 stars:** "What did you like about Priya?"
   - Any free text works. The two example phrases are optional shortcuts that only fill the box; they go to the AI like typed words.
   - "Build my card" is grey and disabled until there is text, and it submits once.
4. **Real AI extraction** on the server, then validation.
5. **One combined screen:** "Preference Card saved", "Your spa preferences", the chips, "Preferred professional: Priya", Done. It appears only after the save succeeded.

### Entry B: book again (automatic branching)

1. Book again → **Swedish massage · Priya**.
2. "Priya isn't available this Saturday." with "Next free: Monday 14 December · 10:00 AM".
3. **Find someone like Priya**. The app checks the browser's saved cards:
   - **Card exists (default):** straight to **Your options**: Priya's next slot and up to two alternatives, each with sample rating, next availability and a true "N of M preferences match" count.
   - **No card:** the same capture screen as Entry A (no rating step) → real AI → saved card → **See your options** → the same Your options screen.

There is no availability switch for customers.

### Entry C: your professionals

- **Priya · Spa** ("Preference card saved"): her card with **Find similar** and **Edit card**. Editing is inline: change, remove (bin button) or add chips, then **Save changes** or **Cancel**. Changes persist.
- **Rahul · Men's grooming** ("No card yet"): opens an **empty editor directly**, with no preview and no AI. Add, change or remove chips, then Save to create his card; it can be edited like Priya's afterwards.
- **Sunita · Bathroom cleaning** ("No card yet"): the same empty editor. Nothing is invented for her.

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

**Live verification status:** the live model **has not been called from this repository's environment**, because no `LOVABLE_API_KEY` is available here. All AI tests use a scripted model. See "Testing" below and [docs/AI_AND_SAFETY.md](docs/AI_AND_SAFETY.md).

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
bunx vitest run                              # 375 tests: unit, storage, AI contract, journeys
bunx tsc --noEmit
bunx eslint .
bun run build                                # default build (cloudflare-module preset)
```

**Scripted tests vs live model.** Every automated AI test replaces the gateway call with a **scripted model** (`src/test/scripted-model.ts`, clearly labelled, never imported by the app). These tests prove that the app validates, grounds, routes and saves correctly for those answers. They are **not** evidence of what the live model answers. Live behaviour can only be checked in Lovable Preview or a published app with Lovable AI enabled (see [docs/AI_AND_SAFETY.md](docs/AI_AND_SAFETY.md#live-test-checklist)).

### Reset browser storage

- **DevTools:** Application → Local Storage → delete `preference-card:sample-v1`, then refresh. Priya's sample card comes back.
- **Console:** `localStorage.removeItem("preference-card:sample-v1"); location.reload()`

### Test Entry B with and without a card

- **With a card:** reset storage (Priya's card is seeded), then Book again → Swedish massage · Priya → Find someone like Priya → Your options.
- **Without a card:**
  1. In the console, run `localStorage.setItem("preference-card:sample-v1", JSON.stringify({version: 2, cards: []}))` and refresh.
  2. Repeat the steps above. The capture screen appears first.
  3. After a successful save, "See your options" opens Your options.
- **Automated:** `src/test/journeys.test.tsx` → "Entry B: book again".

### Test Priya available and unavailable (no customer toggle)

- Customers always see the sample data: Priya is **unavailable**.
- **Developer-only:** open `/?view=book-again&booking=booking-spa&avail=available` to preview the available view (slot, card, "Continue with Priya", "Sample availability · Nothing is booked."). Nothing in the app links to it.
- **Automated:** covered in the journey tests.

### Test Rahul's and Priya's cards

- **Rahul:** Your professionals → Rahul (empty editor) → add chips → Save changes → "Card saved" → refresh → Edit card → change → Save changes.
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

- **Live AI not yet verified:** it needs Lovable Preview with Lovable AI enabled.
- **Matching:** no synonyms, Hindi or Hinglish.
- **Complaint rules:** a fixed rule set plus the model's flag, so some cases may be missed or over-flagged.
- **Edited and created chips:** stored as typed, with no AI check.
- **Browser-only storage:** no sign-in, no server store, no rate limiting.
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
