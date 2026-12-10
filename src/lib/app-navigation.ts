import {
  OFFERED_CATEGORIES,
  PAST_BOOKINGS,
  SAMPLE_PROFESSIONALS,
  type ServiceCategory,
} from "@/data/sample";
import { isSlotKey } from "@/lib/sample-availability";

/**
 * Top-level screens of the Preference Card prototype. Every screen lives in the home
 * route (`/`); the current one is kept in a validated `view` search parameter so that
 * the browser's back button moves between screens.
 *
 * Three journeys start from Home: after a recent booking (booking → worked),
 * book again (services → book-again → choose → appointment, or matches) and your
 * professionals (professionals → professional, with the time selector on that screen →
 * appointment; matches or describe → … → saved). Only screens that are actually built are listed. An unknown or invalid value falls
 * back to Home: the URL is never trusted to open a screen that does not exist. Screens
 * that need an in-memory draft (result, confirm) fall back to Home when the draft
 * is missing, for example after a refresh.
 */
export const APP_VIEWS = [
  "home",
  "cards",
  "storage",
  "describe",
  "booking",
  "worked",
  "book-again",
  "choose",
  "appointment",
  "result",
  "confirm",
  "saved",
  "card",
  "matches",
  "available",
  "professionals",
  "professional",
] as const;

export type AppView = (typeof APP_VIEWS)[number];

/** Screens that only make sense with an in-memory draft. */
export const DRAFT_VIEWS = ["result", "confirm"] as const satisfies readonly AppView[];

export type BookingId = (typeof PAST_BOOKINGS)[number]["id"];

type BookedProfessionalId = NonNullable<(typeof PAST_BOOKINGS)[number]["professionalId"]>;
/** A professional from a past synthetic booking, for the "Your professionals" journey. */
export type ProfessionalId = BookedProfessionalId;

/** The validated search parameters of the home route. Home is the absence of `view`. */
export interface HomeSearch {
  view?: Exclude<AppView, "home">;
  /** A synthetic booking: the journey's context on the screens that use one. */
  booking?: BookingId;
  /** A preselected service, for the describe screen. */
  category?: ServiceCategory;
  /** A saved card's id, for the saved, card and matches screens. */
  card?: string;
  /** A past professional: the professional screen, or the Entry C screen to return to. */
  pro?: ProfessionalId;
  /** Any sample professional, or "best" (Best available for the booking's service). */
  who?: string;
  /** A sample slot, "YYYY-MM-DDTHH:MM" in Asia/Kolkata time. */
  at?: string;
}

/** The screen plus the parameters it uses. */
export type Screen =
  | { view: "home" | "cards" | "storage" | "result" | "confirm" | "professionals" }
  | {
      view: "describe";
      category: ServiceCategory | null;
      bookingId?: BookingId | null;
      /** "Your professionals": the professional the new card is for. */
      professionalId?: ProfessionalId | null;
    }
  | { view: "booking"; bookingId: BookingId | null }
  | { view: "book-again"; bookingId: BookingId | null }
  /** Book again's "Skip": everyone available for the service, unranked, with no card. */
  | { view: "available"; bookingId: BookingId | null }
  | { view: "worked"; bookingId: BookingId | null }
  /** The date and time selector for one professional. Nothing is booked. */
  | {
      view: "choose";
      professionalId: string | null;
      bookingId?: BookingId | null;
      /** The slot selected before, if any (for example after Back from the confirmation). */
      slotKey?: string | null;
      /** Opened from "Your professionals": Back returns to this professional. */
      returnTo?: ProfessionalId | null;
    }
  /** The prototype confirmation of a selected slot. Nothing is booked. */
  | {
      view: "appointment";
      professionalId: string | null;
      slotKey: string | null;
      bookingId?: BookingId | null;
      /** Opened from "Your professionals": the professional screen to return to. */
      returnTo?: ProfessionalId | null;
    }
  | {
      view: "saved";
      cardId: string | null;
      bookingId?: BookingId | null;
      /** "Your professionals": Done returns to the list. */
      professionalId?: ProfessionalId | null;
    }
  | { view: "card"; cardId: string | null; bookingId?: BookingId | null }
  /** Your options. Without a card (Book again, no card yet), the options are service-based. */
  | {
      view: "matches";
      cardId: string | null;
      bookingId?: BookingId | null;
      /** Opened from "Your professionals": Back returns to this professional. */
      professionalId?: ProfessionalId | null;
    }
  | { view: "professional"; professionalId: ProfessionalId | null };

const CARD_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;

/** Views that carry a booking as context. */
const BOOKING_VIEWS: readonly AppView[] = [
  "booking",
  "worked",
  "book-again",
  "choose",
  "appointment",
  "describe",
  "saved",
  "card",
  "matches",
  "available",
];
const CARD_VIEWS: readonly AppView[] = ["saved", "card", "matches"];

function isAppView(value: unknown): value is AppView {
  return typeof value === "string" && APP_VIEWS.some((view) => view === value);
}

function isBookingId(value: unknown): value is BookingId {
  return typeof value === "string" && PAST_BOOKINGS.some((booking) => booking.id === value);
}

function isProfessionalId(value: unknown): value is ProfessionalId {
  return (
    typeof value === "string" &&
    PAST_BOOKINGS.some(
      (booking) => booking.professionalId !== null && booking.professionalId === value,
    )
  );
}

function isSampleProfessionalId(value: unknown): value is string {
  return typeof value === "string" && SAMPLE_PROFESSIONALS.some((item) => item.id === value);
}

function isServiceCategory(value: unknown): value is ServiceCategory {
  // Only services offered to customers: Kitchen cleaning is not.
  return typeof value === "string" && OFFERED_CATEGORIES.some((category) => category === value);
}

/**
 * Validates raw search parameters. Anything other than a known, non-home view is
 * dropped, which shows Home. A parameter is kept only on the screen that uses it, and
 * only when its value is valid. Unknown extra parameters are discarded.
 */
export function parseHomeSearch(raw: Record<string, unknown>): HomeSearch {
  const view = raw["view"];
  if (!isAppView(view) || view === "home") return {};

  const search: HomeSearch = { view };
  if (BOOKING_VIEWS.includes(view) && isBookingId(raw["booking"])) {
    search.booking = raw["booking"];
  }
  if (view === "describe" && isServiceCategory(raw["category"])) {
    search.category = raw["category"];
  }
  const card = raw["card"];
  if (CARD_VIEWS.includes(view) && typeof card === "string" && CARD_ID_PATTERN.test(card)) {
    search.card = card;
  }
  if (
    (view === "professional" ||
      view === "describe" ||
      view === "matches" ||
      view === "saved" ||
      view === "choose" ||
      view === "appointment") &&
    isProfessionalId(raw["pro"])
  ) {
    search.pro = raw["pro"];
  }
  if (
    (view === "choose" || view === "appointment") &&
    (isSampleProfessionalId(raw["who"]) || raw["who"] === "best")
  ) {
    search.who = raw["who"];
  }
  if ((view === "choose" || view === "appointment") && isSlotKey(raw["at"])) {
    search.at = raw["at"];
  }
  return search;
}

/** The screen to show for validated search parameters. */
export function screenFromSearch(search: HomeSearch): Screen {
  const view = search.view ?? "home";
  switch (view) {
    case "describe":
      return {
        view,
        category: search.category ?? null,
        bookingId: search.booking ?? null,
        professionalId: search.pro ?? null,
      };
    case "booking":
    case "worked":
    case "book-again":
    case "available":
      return { view, bookingId: search.booking ?? null };
    case "choose":
      return {
        view,
        professionalId: search.who ?? null,
        bookingId: search.booking ?? null,
        slotKey: search.at ?? null,
        returnTo: search.pro ?? null,
      };
    case "appointment":
      return {
        view,
        professionalId: search.who ?? null,
        slotKey: search.at ?? null,
        bookingId: search.booking ?? null,
        returnTo: search.pro ?? null,
      };
    case "saved":
      return {
        view,
        cardId: search.card ?? null,
        bookingId: search.booking ?? null,
        professionalId: search.pro ?? null,
      };
    case "card":
      return { view, cardId: search.card ?? null, bookingId: search.booking ?? null };
    case "matches":
      return {
        view,
        cardId: search.card ?? null,
        bookingId: search.booking ?? null,
        professionalId: search.pro ?? null,
      };
    case "professional":
      return { view, professionalId: search.pro ?? null };
    default:
      return { view };
  }
}

/** The screen's view name for validated search parameters. */
export function viewFromSearch(search: HomeSearch): AppView {
  return search.view ?? "home";
}

function withBooking(search: HomeSearch, bookingId: BookingId | null | undefined): HomeSearch {
  return bookingId === null || bookingId === undefined ? search : { ...search, booking: bookingId };
}

/** Search parameters that open a screen. */
export function searchForScreen(screen: Screen): HomeSearch {
  switch (screen.view) {
    case "home":
      return {};
    case "describe": {
      const search = withBooking(
        screen.category === null
          ? { view: screen.view }
          : { view: screen.view, category: screen.category },
        screen.bookingId,
      );
      return screen.professionalId === null || screen.professionalId === undefined
        ? search
        : { ...search, pro: screen.professionalId };
    }
    case "booking":
    case "worked":
    case "book-again":
    case "available":
      return withBooking({ view: screen.view }, screen.bookingId);
    case "choose":
    case "appointment": {
      const search: HomeSearch = withBooking({ view: screen.view }, screen.bookingId);
      if (screen.professionalId !== null) search.who = screen.professionalId;
      if (screen.slotKey !== null && screen.slotKey !== undefined) search.at = screen.slotKey;
      if (screen.returnTo !== null && screen.returnTo !== undefined) search.pro = screen.returnTo;
      return search;
    }
    case "saved": {
      const search = withBooking(
        screen.cardId === null ? { view: screen.view } : { view: screen.view, card: screen.cardId },
        screen.bookingId,
      );
      return screen.professionalId === null || screen.professionalId === undefined
        ? search
        : { ...search, pro: screen.professionalId };
    }
    case "card":
      return withBooking(
        screen.cardId === null ? { view: screen.view } : { view: screen.view, card: screen.cardId },
        screen.bookingId,
      );
    case "matches": {
      const search = withBooking(
        screen.cardId === null ? { view: screen.view } : { view: screen.view, card: screen.cardId },
        screen.bookingId,
      );
      return screen.professionalId === null || screen.professionalId === undefined
        ? search
        : { ...search, pro: screen.professionalId };
    }
    case "professional":
      return screen.professionalId === null
        ? { view: screen.view }
        : { view: screen.view, pro: screen.professionalId };
    default:
      return { view: screen.view };
  }
}

/** Search parameters for a screen that takes no parameters. */
export function searchForView(
  view: "home" | "cards" | "storage" | "describe" | "booking" | "book-again" | "professionals",
): HomeSearch {
  return view === "home" ? {} : { view };
}

/**
 * Where a screen's in-app back link goes: one level up, never out of the app. Draft
 * screens go back to the screen where the customer wrote or reviewed their words, which
 * the caller provides.
 */
export function parentScreen(screen: Screen, captureScreen: Screen | null): Screen | null {
  switch (screen.view) {
    case "home":
      return null;
    case "booking":
      return { view: "home" };
    case "worked":
      return { view: "booking", bookingId: screen.bookingId };
    case "book-again":
      return screen.bookingId === null ? { view: "home" } : { view: "book-again", bookingId: null };
    case "available":
      return { view: "book-again", bookingId: screen.bookingId };
    case "describe":
      // "Your professionals": back to the professional the card is for.
      if (screen.professionalId !== null && screen.professionalId !== undefined) {
        return { view: "professional", professionalId: screen.professionalId };
      }
      return screen.bookingId === null || screen.bookingId === undefined
        ? { view: "home" }
        : { view: "book-again", bookingId: screen.bookingId };
    case "result":
    case "confirm":
      // The card preview goes back to where the customer wrote their words.
      return captureScreen ?? { view: "home" };
    case "choose":
      if (screen.returnTo !== null && screen.returnTo !== undefined) {
        return { view: "professional", professionalId: screen.returnTo };
      }
      return screen.bookingId === null || screen.bookingId === undefined
        ? { view: "home" }
        : { view: "book-again", bookingId: screen.bookingId };
    case "appointment":
      // From "Your professionals", the selector is on the professional's own screen.
      if (screen.returnTo !== null && screen.returnTo !== undefined) {
        return { view: "professional", professionalId: screen.returnTo };
      }
      return {
        view: "choose",
        professionalId: screen.professionalId,
        bookingId: screen.bookingId ?? null,
        slotKey: screen.slotKey,
      };
    case "saved":
      return { view: "cards" };
    case "card":
      return screen.bookingId === null || screen.bookingId === undefined
        ? { view: "cards" }
        : { view: "book-again", bookingId: screen.bookingId };
    case "matches":
      // Back to where the customer came from: their professional, the booking, or the card.
      if (screen.professionalId !== null && screen.professionalId !== undefined) {
        return { view: "professional", professionalId: screen.professionalId };
      }
      if (screen.bookingId !== null && screen.bookingId !== undefined) {
        return { view: "book-again", bookingId: screen.bookingId };
      }
      return { view: "card", cardId: screen.cardId, bookingId: null };
    case "professional":
      return { view: "professionals" };
    default:
      return { view: "home" };
  }
}
