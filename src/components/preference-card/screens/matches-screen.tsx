import { Link } from "@tanstack/react-router";
import { Star, UserRound } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { PreferenceCard, SampleProfessional } from "@/data/sample";
import { useNow } from "@/hooks/use-now";
import { searchForScreen, searchForView, type BookingId } from "@/lib/app-navigation";
import { earliestSlot } from "@/lib/sample-availability";
import { cn } from "@/lib/utils";

import { findBooking, professionalById, professionalFor, type Booking } from "../booking-data";
import { preferenceAlternatives, serviceAlternatives } from "../alternatives";
import { MatchPanel } from "../match-panel";
import { SlotText } from "../professional-status";
import { ScreenHeading } from "../screen-heading";
import { actionClass } from "../styles";
import { WithSavedCard } from "./card-screen";

/**
 * Your options. The customer's own professional first, as their preferred and still valid
 * choice with their next sample slot; then up to two alternatives with their own slots.
 * With a saved card the alternatives are matched to it; without one (Book again, no card
 * yet) they are for the same service only, said so plainly, with no match counts.
 */
export function MatchesScreen({
  cardId,
  bookingId,
}: {
  cardId: string | null;
  bookingId: BookingId | null;
}) {
  const booking = findBooking(bookingId);
  if (cardId === null) {
    if (booking === null) {
      return (
        <div className="space-y-4">
          <ScreenHeading>We couldn't find that booking</ScreenHeading>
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
    return <Options card={null} booking={booking} />;
  }
  return (
    <WithSavedCard cardId={cardId}>
      {(card) => <Options card={card} booking={booking} />}
    </WithSavedCard>
  );
}

function Options({ card, booking }: { card: PreferenceCard | null; booking: Booking | null }) {
  const fromBooking = booking === null ? null : professionalFor(booking);
  const own =
    fromBooking ??
    (card === null ? null : professionalById(card.preferredProfessional?.id ?? null));
  const bookingId = booking?.id ?? null;
  const alternatives =
    card !== null
      ? preferenceAlternatives(card, own?.id ?? null)
      : booking !== null
        ? serviceAlternatives(booking.category, own?.id ?? null)
        : [];

  return (
    <div className="space-y-6">
      <ScreenHeading>Your options</ScreenHeading>
      {own !== null ? <PreferredOption professional={own} bookingId={bookingId} /> : null}
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          {card !== null
            ? own !== null
              ? `Or someone like ${own.name}`
              : "People who match your card"
            : `Other ${booking?.category.toLocaleLowerCase() ?? ""} professionals`}
        </h2>
        <p className="mt-1 text-base text-muted-foreground">
          {card !== null
            ? "Matched to your Preference Card."
            : `Based on the service only. There's no Preference Card${
                own !== null ? ` for ${own.name}` : ""
              } yet, so these aren't matched to your preferences.`}
        </p>
      </div>
      <MatchPanel
        alternatives={alternatives}
        total={card === null ? null : card.preferences.length}
        bookingId={bookingId}
      />
      {card === null && booking !== null ? (
        <Link
          to="/"
          search={searchForScreen({
            view: "describe",
            category: booking.category,
            bookingId: booking.id,
          })}
          className={cn(actionClass.secondary, "w-full")}
        >
          Create a Preference Card for better matches
        </Link>
      ) : null}
    </div>
  );
}

/** The customer's own professional, shown as their preferred option: never as an error. */
function PreferredOption({
  professional,
  bookingId,
}: {
  professional: SampleProfessional;
  bookingId: BookingId | null;
}) {
  const now = useNow();
  return (
    <section
      aria-label={`Preferred professional: ${professional.name}`}
      className="rounded-2xl border-2 border-primary bg-highlight p-5"
    >
      <p className="flex items-center gap-2 text-base font-medium text-primary-strong">
        <UserRound aria-hidden="true" className="size-5 shrink-0" />
        Your preferred professional
      </p>
      <div className="mt-2 flex items-start justify-between gap-3">
        <p className="text-xl font-semibold tracking-tight">{professional.name}</p>
        <p className="inline-flex shrink-0 items-center gap-1 text-lg font-medium">
          <Star aria-hidden="true" className="size-5 fill-current text-primary" />
          {professional.rating.toFixed(1)}
          <span className="sr-only"> out of 5</span>
        </p>
      </div>
      <p className="mt-2 text-lg leading-snug">
        Next available:{" "}
        {now !== null ? (
          <span className="font-semibold">
            <SlotText slot={earliestSlot(professional.id, now)} now={now} />
          </span>
        ) : (
          <Skeleton className="inline-block h-5 w-40 align-middle" />
        )}
      </p>
      <Link
        to="/"
        search={searchForScreen({ view: "choose", professionalId: professional.id, bookingId })}
        className={cn(actionClass.secondary, "mt-4 w-full")}
      >
        Choose a time with {professional.name}
      </Link>
    </section>
  );
}
