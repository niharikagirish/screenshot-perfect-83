import { createContext, useContext } from "react";

import type { UseCaptureFlow } from "@/hooks/use-capture-flow";
import type { UsePreferenceCards } from "@/hooks/use-preference-cards";
import type { BookingId, ProfessionalId, Screen } from "@/lib/app-navigation";
import type { ReviewAction, ReviewDraft } from "@/lib/card-draft";

export interface ReviewState {
  draft: ReviewDraft | null;
  dispatch: (action: ReviewAction) => void;
  begin: (draft: ReviewDraft) => void;
  clear: () => void;
}

/** Shared, in-memory state of the prototype. Nothing here leaves the browser except via the extraction server function. */
export interface JourneyContext {
  bookingId: BookingId | null;
  professionalId: ProfessionalId | null;
}

export const NO_JOURNEY: JourneyContext = { bookingId: null, professionalId: null };

export interface AppContextValue {
  cards: UsePreferenceCards;
  flow: UseCaptureFlow;
  review: ReviewState;
  /**
   * The booking (and, from "Your professionals", the professional) a describe journey is
   * about, so that review and save can return to it. Null for other journeys.
   */
  journey: JourneyContext & { set: (context: JourneyContext) => void };
  /** The card saved most recently in this session: only then does "saved" show. */
  lastSave: { cardId: string } | null;
  setLastSave: (save: { cardId: string } | null) => void;
  /**
   * A one-off message for one screen, such as "Rahul's card was deleted." on Your
   * professionals. It goes as soon as the customer moves to another screen.
   */
  notice: { view: Screen["view"]; text: string } | null;
  setNotice: (notice: { view: Screen["view"]; text: string } | null) => void;
  /**
   * Reset demo, after the evaluator confirmed: the initial sample cards in storage, and no
   * unfinished journey, draft, selection or message in memory. False if storage refused.
   */
  resetDemo: () => boolean;
  /** Opens a screen; `replace` keeps a transient screen out of the back history. */
  go: (screen: Screen, options?: { replace?: boolean }) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (value === null) throw new Error("useApp must be used inside the Preference Card app");
  return value;
}
