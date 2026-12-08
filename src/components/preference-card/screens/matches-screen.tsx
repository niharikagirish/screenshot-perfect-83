import { SAMPLE_PROFESSIONALS, type SampleProfessional } from "@/data/sample";
import type { BookingId } from "@/lib/app-navigation";

import { findBooking, professionalFor } from "../booking-data";
import { MatchPanel } from "../match-panel";
import { ProfessionalStatus } from "../professional-status";
import { ScreenHeading } from "../screen-heading";
import { WithSavedCard } from "./card-screen";

/**
 * Your options for one saved card: the customer's own professional first (from the
 * booking, or the card's optional link), then other synthetic professionals who match.
 */
export function MatchesScreen({
  cardId,
  bookingId,
}: {
  cardId: string | null;
  bookingId: BookingId | null;
}) {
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
        return (
          <div className="space-y-6">
            <ScreenHeading>Your options</ScreenHeading>
            {own !== null ? <ProfessionalStatus professional={own} /> : null}
            <h2 className="text-xl font-semibold tracking-tight">
              {own !== null ? `Others like ${own.name}` : "People who match your card"}
            </h2>
            <MatchPanel card={card} excludeId={own?.id ?? null} />
          </div>
        );
      }}
    </WithSavedCard>
  );
}
