import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useCaptureFlow } from "@/hooks/use-capture-flow";
import { usePreferenceCards } from "@/hooks/use-preference-cards";
import { parentScreen, searchForScreen, type Screen } from "@/lib/app-navigation";
import { reviewReducer, type ReviewAction, type ReviewDraft } from "@/lib/card-draft";
import { clearCardPromptOptOut } from "@/lib/card-prompt-opt-out";
import type { ExtractionResult } from "@/lib/extraction-contract";

import { AppContext, NO_JOURNEY, type AppContextValue, type JourneyContext } from "./app-context";
import { AppShell, type BackLink } from "./app-shell";
import { captureScreenFor } from "./display";
import { BookAgainScreen } from "./screens/book-again-screen";
import { BookingScreen } from "./screens/booking-screen";
import { CardScreen } from "./screens/card-screen";
import { CardsScreen } from "./screens/cards-screen";
import { AppointmentScreen, ChooseScreen } from "./screens/choose-screen";
import { ConfirmScreen } from "./screens/confirm-screen";
import { DescribeScreen } from "./screens/describe-screen";
import { HomeScreen } from "./screens/home-screen";
import { AvailableScreen, MatchesScreen } from "./screens/matches-screen";
import { ProfessionalScreen, ProfessionalsScreen } from "./screens/professionals-screen";
import { ResultScreen } from "./screens/result-screen";
import { SavedScreen } from "./screens/saved-screen";
import { StorageRecoveryScreen } from "./screens/storage-recovery-screen";
import { WorkedScreen } from "./screens/worked-screen";

const SCREEN_LABELS: Record<Screen["view"], string> = {
  home: "Home",
  cards: "Your cards",
  storage: "Saved data",
  describe: "Your words",
  booking: "Your rating",
  worked: "What you liked",
  "book-again": "Book again",
  choose: "Choose a time",
  appointment: "Time selected",
  result: "Result",
  confirm: "Saving",
  saved: "Saved card",
  card: "Your card",
  matches: "Your options",
  available: "Your options",
  professionals: "Your professionals",
  professional: "Professional",
};

function ScreenContent({ screen }: { screen: Screen }) {
  switch (screen.view) {
    case "cards":
      return <CardsScreen />;
    case "storage":
      return <StorageRecoveryScreen />;
    case "describe":
      return (
        <DescribeScreen
          presetCategory={screen.category}
          bookingId={screen.bookingId ?? null}
          professionalId={screen.professionalId ?? null}
        />
      );
    case "booking":
      return <BookingScreen bookingId={screen.bookingId} />;
    case "worked":
      return <WorkedScreen bookingId={screen.bookingId} />;
    case "card":
      return <CardScreen cardId={screen.cardId} bookingId={screen.bookingId ?? null} />;
    case "professionals":
      return <ProfessionalsScreen />;
    case "professional":
      return (
        <ProfessionalScreen
          key={screen.professionalId ?? "none"}
          professionalId={screen.professionalId}
        />
      );
    case "book-again":
      return <BookAgainScreen bookingId={screen.bookingId} />;
    case "result":
      return <ResultScreen />;
    case "confirm":
      return <ConfirmScreen />;
    case "saved":
      return (
        <SavedScreen
          cardId={screen.cardId}
          bookingId={screen.bookingId ?? null}
          professionalId={screen.professionalId ?? null}
        />
      );
    case "choose":
      return (
        <ChooseScreen
          key={`${screen.professionalId ?? ""}|${screen.slotKey ?? ""}`}
          professionalId={screen.professionalId}
          bookingId={screen.bookingId ?? null}
          slotKey={screen.slotKey ?? null}
          returnTo={screen.returnTo ?? null}
        />
      );
    case "appointment":
      return (
        <AppointmentScreen
          professionalId={screen.professionalId}
          slotKey={screen.slotKey}
          bookingId={screen.bookingId ?? null}
          returnTo={screen.returnTo ?? null}
        />
      );
    case "available":
      return <AvailableScreen bookingId={screen.bookingId} />;
    case "matches":
      return (
        <MatchesScreen
          cardId={screen.cardId}
          bookingId={screen.bookingId ?? null}
          professionalId={screen.professionalId ?? null}
        />
      );
    default:
      return <HomeScreen />;
  }
}

/**
 * Every Preference Card screen, rendered inside the home route. The current screen comes
 * from the validated search parameters; drafts live in memory only and are lost on
 * refresh, in which case draft screens return to Home.
 */
export function PreferenceCardApp({
  screen,
  extract,
}: {
  screen: Screen;
  /** Test seam: replaces the extraction server function. */
  extract?: (request: { data: unknown }) => Promise<ExtractionResult>;
}) {
  const navigate = useNavigate();
  const cards = usePreferenceCards();
  const flow = useCaptureFlow(extract);
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const [journeyContext, setJourneyContext] = useState<JourneyContext>(NO_JOURNEY);
  const [lastSave, setLastSave] = useState<AppContextValue["lastSave"]>(null);
  const [notice, setNotice] = useState<AppContextValue["notice"]>(null);
  const mainRef = useRef<HTMLDivElement>(null);

  const go = useCallback<AppContextValue["go"]>(
    (target, options) => {
      void navigate({
        to: "/",
        search: searchForScreen(target),
        replace: options?.replace ?? false,
      });
    },
    [navigate],
  );

  const review = useMemo<AppContextValue["review"]>(
    () => ({
      draft,
      dispatch: (action: ReviewAction) =>
        setDraft((current) => (current === null ? current : reviewReducer(current, action))),
      begin: (next: ReviewDraft) => setDraft(next),
      clear: () => setDraft(null),
    }),
    [draft],
  );

  const journey = useMemo<AppContextValue["journey"]>(
    () => ({ ...journeyContext, set: setJourneyContext }),
    [journeyContext],
  );

  const { resetDemo: resetCards } = cards;
  const { dispatch: flowDispatch } = flow;
  const resetDemo = useCallback((): boolean => {
    const ok = resetCards();
    clearCardPromptOptOut();
    // Unfinished journeys and temporary state go too, whatever storage did.
    flowDispatch({ type: "reset" });
    setDraft(null);
    setJourneyContext(NO_JOURNEY);
    setLastSave(null);
    setNotice({
      view: "home",
      text: ok ? "The demo was reset." : "The demo couldn't be reset in this browser.",
    });
    return ok;
  }, [resetCards, flowDispatch]);

  const value = useMemo<AppContextValue>(
    () => ({
      cards,
      flow,
      review,
      go,
      journey,
      lastSave,
      setLastSave,
      notice,
      setNotice,
      resetDemo,
    }),
    [cards, flow, review, go, journey, lastSave, notice, resetDemo],
  );

  // A focus target changes with the screen, and also when the result screen moves from
  // "reading your words" to its outcome.
  const focusKey = `${JSON.stringify(searchForScreen(screen))}|${
    screen.view === "result" ? flow.state.status : ""
  }`;
  const previousFocusKey = useRef(focusKey);
  // A message belongs to one screen: moving to any other screen clears it.
  useEffect(() => {
    setNotice((current) => (current !== null && current.view !== screen.view ? null : current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);
  useEffect(() => {
    if (previousFocusKey.current === focusKey) return;
    previousFocusKey.current = focusKey;
    if (screen.view !== "result") window.scrollTo({ top: 0 });
    mainRef.current?.querySelector<HTMLElement>("[data-screen-heading]")?.focus();
  });

  const capture =
    flow.state.status === "idle" ? null : captureScreenFor(flow.state.input, journeyContext);
  const parent = parentScreen(screen, capture);
  const back: BackLink | null =
    parent === null ? null : { search: searchForScreen(parent), label: SCREEN_LABELS[parent.view] };

  return (
    <AppContext.Provider value={value}>
      <AppShell back={back}>
        <div
          ref={mainRef}
          key={JSON.stringify(searchForScreen(screen))}
          className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300"
        >
          <ScreenContent screen={screen} />
        </div>
      </AppShell>
    </AppContext.Provider>
  );
}
