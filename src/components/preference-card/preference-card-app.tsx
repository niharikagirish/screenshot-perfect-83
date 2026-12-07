import { useEffect, useRef } from "react";

import { usePreferenceCards } from "@/hooks/use-preference-cards";
import { parentView, type AppView } from "@/lib/app-navigation";

import { AppShell } from "./app-shell";
import { CardsScreen } from "./screens/cards-screen";
import { HomeScreen } from "./screens/home-screen";
import { StorageRecoveryScreen } from "./screens/storage-recovery-screen";

/**
 * Every Preference Card screen, rendered inside the home route. The current screen comes
 * from the validated `view` search parameter.
 */
export function PreferenceCardApp({ view }: { view: AppView }) {
  const cards = usePreferenceCards();
  const mainRef = useRef<HTMLDivElement>(null);
  const previousView = useRef(view);

  // On a screen change (not the first render), start at the top and move focus to the
  // new screen's heading so keyboard and screen-reader users know where they are.
  useEffect(() => {
    if (previousView.current === view) return;
    previousView.current = view;
    window.scrollTo({ top: 0 });
    mainRef.current?.querySelector<HTMLElement>("[data-screen-heading]")?.focus();
  }, [view]);

  return (
    <AppShell backTo={parentView(view)}>
      <div ref={mainRef} key={view}>
        {view === "cards" ? (
          <CardsScreen cardsState={cards.state} />
        ) : view === "storage" ? (
          <StorageRecoveryScreen cards={cards} />
        ) : (
          // Home, and a safe fallback for anything unexpected.
          <HomeScreen cardsState={cards.state} />
        )}
      </div>
    </AppShell>
  );
}
