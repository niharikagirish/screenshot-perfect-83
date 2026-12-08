import { Link } from "@tanstack/react-router";
import { Star, UserRound } from "lucide-react";
import { useState } from "react";

import { SAMPLE_PROFESSIONALS, type SampleProfessional } from "@/data/sample";
import { searchForScreen, type BookingId } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { availabilityOf, findBooking, professionalFor } from "../booking-data";
import { MatchPanel } from "../match-panel";
import { SlotText } from "../professional-status";
import { ScreenHeading } from "../screen-heading";
import { actionClass } from "../styles";
import { WithSavedCard } from "./card-screen";

/**
 * Your options for one saved card: the customer's own professional first, as their
 * preferred and still valid choice (wait for their next slot), then up to two other
 * synthetic professionals who match the card. Choosing is a prototype selection only.
 */
export function MatchesScreen({
  cardId,
  bookingId,
}: {
  cardId: string | null;
  bookingId: BookingId | null;
}) {
  const [chosen, setChosen] = useState<SampleProfessional | null>(null);
  return (
    <WithSavedCard cardId={cardId}>
      {(card) => {
        const booking = findBooking(bookingId);
        const fromBooking = booking === null ? null : professionalFor(booking);
        const linked: SampleProfessional | null =
          card.preferredProfessional === null
            ? null
            : (SAMPLE_PROFESSIONALS.find((item) => item.id === card.preferredProfessional?.id) ??
              null);
        const own = fromBooking ?? linked;
        const choose = (id: string) =>
          setChosen(SAMPLE_PROFESSIONALS.find((item) => item.id === id) ?? null);
        return (
          <div className="space-y-6">
            <ScreenHeading>Your options</ScreenHeading>
            {own !== null ? (
              <PreferredOption
                professional={own}
                waitBookingId={booking !== null && fromBooking !== null ? booking.id : null}
                chosen={chosen?.id === own.id}
                onChoose={() => setChosen(own)}
              />
            ) : null}
            <h2 className="text-xl font-semibold tracking-tight">
              {own !== null ? `Or someone like ${own.name}` : "People who match your card"}
            </h2>
            <MatchPanel
              card={card}
              excludeId={own?.id ?? null}
              selectedId={chosen?.id ?? null}
              onChoose={choose}
            />
            {chosen !== null ? (
              <p role="status" className="rounded-xl bg-success-surface p-4 text-base text-success">
                You chose {chosen.name}, {availabilityOf(chosen).slot}. Prototype selection only:
                nothing has been booked.
              </p>
            ) : null}
          </div>
        );
      }}
    </WithSavedCard>
  );
}

/**
 * The customer's own professional, shown as their preferred option: never as an error.
 * When unavailable this Saturday, the action is to wait for their next sample slot.
 */
function PreferredOption({
  professional,
  waitBookingId,
  chosen,
  onChoose,
}: {
  professional: SampleProfessional;
  /** The booking to wait on, when the professional came from one. */
  waitBookingId: BookingId | null;
  chosen: boolean;
  onChoose: () => void;
}) {
  const { status, slot } = availabilityOf(professional);
  const available = status === "available";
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
        {available ? (
          <>
            Free <SlotText availability={slot} />
          </>
        ) : (
          <>
            Unavailable Saturday · next free <SlotText availability={slot} />
          </>
        )}
      </p>
      {!available && waitBookingId !== null ? (
        <Link
          to="/"
          search={searchForScreen({ view: "wait", bookingId: waitBookingId })}
          className={cn(actionClass.secondary, "mt-4 w-full")}
        >
          Wait for {professional.name}
        </Link>
      ) : (
        <button
          type="button"
          aria-pressed={chosen}
          onClick={onChoose}
          className={cn(chosen ? actionClass.primary : actionClass.secondary, "mt-4 w-full")}
        >
          {chosen ? "Chosen" : `Choose ${professional.name}`}
        </button>
      )}
    </section>
  );
}
