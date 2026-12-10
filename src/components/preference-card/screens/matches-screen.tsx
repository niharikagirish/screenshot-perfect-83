import { Link } from "@tanstack/react-router";
import { Pencil } from "lucide-react";

import { SAMPLE_PROFESSIONALS, type PreferenceCard } from "@/data/sample";
import {
  searchForScreen,
  searchForView,
  type BookingId,
  type ProfessionalId,
} from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { preferenceAlternatives } from "../alternatives";
import { useApp } from "../app-context";
import { findBooking, professionalById, professionalFor, type Booking } from "../booking-data";
import { findSimilarTarget } from "../card-actions";
import { MatchPanel } from "../match-panel";
import { NextAvailable, Rating } from "../professional-status";
import { SavedCard } from "../saved-card";
import { ScreenHeading } from "../screen-heading";
import { actionClass, surfaceClass } from "../styles";
import { WithSavedCard } from "./card-screen";

/**
 * Your options for "Find someone like Priya": professionals for the same service matched
 * to the customer's Preference Card (Anita and Meena for Priya's Spa card), each with a
 * genuine "N of M preferences match" count and their next available slot. A match only
 * counts preferences their profile supports, and never one it contradicts. From Book again,
 * the saved card's preferences show above the matches, with a small link to the card.
 */
export function MatchesScreen({
  cardId,
  bookingId,
  professionalId,
}: {
  cardId: string | null;
  bookingId: BookingId | null;
  professionalId: ProfessionalId | null;
}) {
  const booking = findBooking(bookingId);
  if (cardId === null) return <NoCard booking={booking} professionalId={professionalId} />;
  return (
    <WithSavedCard cardId={cardId}>
      {(card) => <Options card={card} booking={booking} professionalId={professionalId} />}
    </WithSavedCard>
  );
}

function Options({
  card,
  booking,
  professionalId,
}: {
  card: PreferenceCard;
  booking: Booking | null;
  professionalId: ProfessionalId | null;
}) {
  const own =
    (booking === null ? null : professionalFor(booking)) ??
    professionalById(card.preferredProfessional?.id ?? null);
  const alternatives = preferenceAlternatives(card, own?.id ?? null);

  return (
    <div className="space-y-6">
      <div>
        <ScreenHeading>
          {own !== null ? `Someone like ${own.name}` : "People who match your card"}
        </ScreenHeading>
        <p className="mt-2 text-lg text-muted-foreground">Matched to your Preference Card.</p>
      </div>
      {professionalId === null ? (
        <div className="space-y-2">
          <div className="flex justify-end">
            <Link
              to="/"
              search={searchForScreen({
                view: "card",
                cardId: card.id,
                bookingId: booking?.id ?? null,
              })}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-primary hover:bg-accent"
            >
              <Pencil aria-hidden="true" className="size-4" />
              Edit card
            </Link>
          </div>
          <SavedCard card={card} />
        </div>
      ) : null}
      <MatchPanel
        alternatives={alternatives}
        total={card.preferences.length}
        bookingId={booking?.id ?? null}
        returnTo={professionalId}
      />
    </div>
  );
}

/** Opened without a card (for example from an old link): matching needs one, so make it. */
function NoCard({
  booking,
  professionalId,
}: {
  booking: Booking | null;
  professionalId: ProfessionalId | null;
}) {
  const { cards } = useApp();
  const state = cards.state;
  return (
    <div className="space-y-4">
      <ScreenHeading>Create a Preference Card first</ScreenHeading>
      <p className="text-lg text-muted-foreground">
        Matching uses your Preference Card. It takes a few words.
      </p>
      {booking !== null && state.status === "ready" ? (
        <Link
          to="/"
          search={searchForScreen(findSimilarTarget(state.cards, booking, professionalId))}
          className={cn(actionClass.primary, "w-full")}
        >
          Continue
        </Link>
      ) : (
        <Link
          to="/"
          search={searchForView("book-again")}
          className={cn(actionClass.primary, "w-full")}
        >
          Book again
        </Link>
      )}
    </div>
  );
}

/**
 * Book again's "Skip · show all available professionals": no card is created or read.
 * The previous professional's next free slot comes first, then everyone else available
 * for the service, by rating, with no match counts.
 */
export function AvailableScreen({ bookingId }: { bookingId: BookingId | null }) {
  const booking = findBooking(bookingId);
  if (booking === null) {
    return (
      <div className="space-y-4">
        <ScreenHeading>Choose a service first</ScreenHeading>
        <Link
          to="/"
          search={searchForView("book-again")}
          className={cn(actionClass.primary, "w-full")}
        >
          Book again
        </Link>
      </div>
    );
  }
  const previous = professionalFor(booking);
  const others = SAMPLE_PROFESSIONALS.filter(
    (professional) =>
      professional.category === booking.category && professional.id !== previous?.id,
  )
    .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name))
    .map((professional) => ({ professional, matched: 0, conflicts: [] }));

  return (
    <div className="space-y-6">
      <div>
        <ScreenHeading>
          {previous !== null ? `Someone like ${previous.name}` : booking.service}
        </ScreenHeading>
        <p className="mt-2 text-lg text-muted-foreground">
          Showing everyone available. Save a card anytime to see best matches.
        </p>
      </div>
      {previous !== null ? (
        <section
          aria-label={`Your previous professional: ${previous.name}`}
          className={cn(surfaceClass, "p-5")}
        >
          <p className="text-base font-medium text-primary-strong">Your previous professional</p>
          <div className="mt-1 flex items-start justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight">{previous.name}</h2>
            <Rating professional={previous} />
          </div>
          <p className="mt-2 text-lg leading-snug">
            <NextAvailable professional={previous} />
          </p>
          <Link
            to="/"
            search={searchForScreen({
              view: "choose",
              professionalId: previous.id,
              bookingId: booking.id,
            })}
            className={cn(actionClass.secondary, "mt-4 w-full")}
          >
            Check {previous.name}'s next available slot
          </Link>
        </section>
      ) : null}
      <MatchPanel alternatives={others} total={0} bookingId={booking.id} showMatches={false} />
    </div>
  );
}
