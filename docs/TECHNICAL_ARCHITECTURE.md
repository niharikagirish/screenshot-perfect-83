# Technical architecture and Lovable hosting

Back to the [README](../README.md).

## Stack

- TanStack Start / Router with React 19 and Tailwind v4.
- Vite through `@lovable.dev/vite-tanstack-config`, which adds nitro with Lovable's publish presets (see Lovable hosting).
- Bun for packages; Vitest with jsdom for tests.

## Layout

| Path                                                     | Role                                                                                                                          |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/index.tsx`                                   | The single home route; validates the search parameters.                                                                       |
| `src/components/preference-card/`                        | App shell, screens (`screens/`), card views and the inline editor (`editable-card.tsx`).                                      |
| `src/lib/app-navigation.ts`                              | Screen model, URL search parameters (`view`, `booking`, `category`, `card`, `pro`, `who`, `at`) and Back targets.             |
| `src/lib/extract-preferences.functions.ts`               | Server function `extractPreferences` (POST).                                                                                  |
| `src/lib/ai/gateway.server.ts`                           | **Server only.** Gateway call, prompt, JSON schema, `isAiConfigured()`. Loaded only by dynamic import inside server handlers. |
| `src/lib/extract-preferences.ts`                         | `runExtraction`: safety, validation, grounding and routing.                                                                   |
| `src/lib/complaint-signals.ts`                           | Local complaint rules.                                                                                                        |
| `src/lib/preference-domain.ts`, `extraction-contract.ts` | Grounding rules, kinds and labels.                                                                                            |
| `src/lib/card-draft.ts`                                  | Drafts and the save plan: new feedback replaces the professional's card (same id), only if it is unchanged since read.        |
| `src/lib/sample-availability.ts`, `src/hooks/use-now.ts` | Sample times relative to now, shown in Asia/Kolkata time: future, within 48 hours; `useNow` avoids SSR mismatches.            |
| `src/lib/card-edit.ts`                                   | Inline edit rules (keep, change, add, remove; at least one chip; at most 80 characters).                                      |
| `src/lib/preference-storage.ts`                          | `localStorage` read and write, validation, corruption backup.                                                                 |
| `src/lib/preference-matching.ts`                         | Matching with avoid and negation; `assessProfessionals` for Someone like Priya (matches and conflicts, no one hidden).        |
| `src/data/sample.ts`, `src/data/example-phrases.ts`      | Synthetic data and the optional example phrases (text only).                                                                  |

## Storage

- `localStorage["preference-card:sample-v1"]` holds a JSON list of cards. Each card has a category, an optional professional and items `{ id, label, quote, source, avoid? }` (`source` is `ai` or `customer`).
- The storage is seeded with Rahul's Men's grooming card on first run; Priya starts with no card.
- Each item is checked when it is read. Unreadable data is copied to `preference-card:corrupted-backup:*` before a confirmed reset.
- A write that would replace a card that changed since it was read (for example, from another tab) is refused.
- **Reset demo** (`resetDemoStorage`) removes every `preference-card:` key and writes the seeded cards again.
- Deleting a card removes only that card; selected times are kept in the URL, never in card storage.

## Lovable hosting

**Nothing has been published or deployed from this branch.**

**How Lovable builds this app.** `vite.config.ts` uses `@lovable.dev/vite-tanstack-config` (Lovable-managed). Inside Lovable's build environment (`LOVABLE_SANDBOX=1`) that package:

- writes the publish output to `dist/`: `dist/client` holds the static assets and `dist/server` holds the TanStack Start server, including every server function;
- builds with one of Lovable's two presets, chosen by `LOVABLE_NITRO_PRESET`:
  - `cloudflare-module` (the default): a Worker module with `nodejs_compat`;
  - `lovable-fetch-bundle`: a single `dist/server/index.mjs` exporting `fetch`.

**Verified locally:**

- Both presets build with `LOVABLE_SANDBOX=1`.
- The `lovable-fetch-bundle` output was served by a small Node harness: `dist/client` as static files, everything else through `dist/server/index.mjs`. With Playwright at 390px and 1280px, all 78 checks passed:
  - SSR and deep links (for example `/?view=professional&pro=priya`) return 200 with the right heading;
  - refresh keeps the screen;
  - browser storage persists edits and new cards across reloads;
  - the extraction server function answers HTTP 200;
  - the safety routes work;
  - there are no console errors.

**Runtime notes:**

- The SDK reads `LOVABLE_API_KEY` from `process.env` (or `Deno.env`).
- In the Worker preset, `nodejs_compat` with a 2026 compatibility date fills `process.env` from the environment's secrets.
- No Cloudflare-only API is used: no KV, no bindings, no `caches`.
- So no TanStack server function had to be moved to a Supabase edge function. The `.env` (Supabase project id, URL and publishable key) is Lovable's own and is unchanged; the app does not use Supabase.

**Secrets:**

- `LOVABLE_API_KEY` is provisioned by Lovable when Lovable AI is enabled for the project, and is available to the server only.
- Never commit it, and never use a `VITE_` prefix.
- After any build, `grep -rl LOVABLE_API_KEY dist/client` must print nothing. It printed nothing for both presets.

**Inspecting AI calls:**

- **Browser:** DevTools → Network → `POST /_serverFn/…`.
- **Server logs (Lovable):** `[preference-extraction]` lines give the model and timing, a missing key, or a gateway error code. The customer's words are never logged.

**Running locally:**

```sh
bun install --frozen-lockfile
bunx vite dev --host 127.0.0.1 --port 8080
```

- Without `LOVABLE_API_KEY`, every journey works except AI extraction, which shows the inline "AI isn't available" message.
- To use AI locally, export a Lovable AI key in that shell first. Never paste it into a file in the repo.

**Reproducing Lovable's builds:**

```sh
LOVABLE_SANDBOX=1 bun run build                                         # cloudflare-module → dist/
LOVABLE_SANDBOX=1 LOVABLE_NITRO_PRESET=lovable-fetch-bundle bun run build  # fetch bundle → dist/
```

`bun run build` without those variables builds the same app to `.output/` (cloudflare-module). Both `dist/` and `.output/` are git-ignored.
