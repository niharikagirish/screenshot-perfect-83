import { PAST_BOOKINGS, SERVICE_CATEGORIES, type ServiceCategory } from "@/data/sample";

/**
 * Top-level screens of the Preference Card prototype. Every screen lives in the home
 * route (`/`); the current one is kept in a validated `view` search parameter so that
 * the browser's back button moves between screens.
 *
 * Three journeys start from Home: after a recent booking (booking → worked),
 * book again (book-again → wait, or matches / describe → … → saved → matches) and your
 * professionals (professionals → professional, or describe → … → saved for a professional
 * with no card). Only screens that are actually built are listed. An unknown or invalid value falls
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
  "wait",
  "result",
  "confirm",
  "saved",
  "card",
  "matches",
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
  /** A past professional, for the professional screen. */
  pro?: ProfessionalId;
  /**
   * Book again only, developer-only: `avail=available` previews the booking's professional
   * as free this Saturday. No customer-facing control sets it. Sample data only.
   */
  avail?: Availability;
}

/** Synthetic availability of a past professional for this Saturday. */
export type Availability = "available" | "unavailable";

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
  | {
      view: "book-again";
      bookingId: BookingId | null;
      /** Developer-only `avail` URL override; null (customers) uses the sample data. */
      availability?: Availability | null;
    }
  | { view: "worked"; bookingId: BookingId | null }
  /** Book again: the prototype's "Wait for {name}" confirmation. Nothing is booked. */
  | { view: "wait"; bookingId: BookingId | null }
  | {
      view: "saved";
      cardId: string | null;
      bookingId?: BookingId | null;
      /** "Your professionals": Done returns to the list. */
      professionalId?: ProfessionalId | null;
    }
  | { view: "card"; cardId: string | null; bookingId?: BookingId | null }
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
  "wait",
  "describe",
  "saved",
  "card",
  "matches",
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

function isServiceCategory(value: unknown): value is ServiceCategory {
  return typeof value === "string" && SERVICE_CATEGORIES.some((category) => category === value);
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
    (view === "professional" || view === "describe" || view === "matches" || view === "saved") &&
    isProfessionalId(raw["pro"])
  ) {
    search.pro = raw["pro"];
  }
  const avail = raw["avail"];
  if (view === "book-again" && (avail === "available" || avail === "unavailable")) {
    search.avail = avail;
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
    case "wait":
      return { view, bookingId: search.booking ?? null };
    case "book-again":
      return { view, bookingId: search.booking ?? null, availability: search.avail ?? null };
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
    case "wait":
      return withBooking({ view: screen.view }, screen.bookingId);
    case "book-again": {
      const search = withBooking({ view: screen.view }, screen.bookingId);
      return screen.availability === null || screen.availability === undefined
        ? search
        : { ...search, avail: screen.availability };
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
    case "describe":
      // "Your professionals" opens the capture directly for a professional with no card.
      if (screen.professionalId !== null && screen.professionalId !== undefined) {
        return { view: "professionals" };
      }
      return screen.bookingId === null || screen.bookingId === undefined
        ? { view: "home" }
        : { view: "book-again", bookingId: screen.bookingId };
    case "result":
    case "confirm":
      // The card preview goes back to where the customer wrote their words.
      return captureScreen ?? { view: "home" };
    case "wait":
      return { view: "book-again", bookingId: screen.bookingId };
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
