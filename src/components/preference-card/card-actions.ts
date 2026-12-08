import type { PreferenceCard } from "@/data/sample";
import type { BookingId, ProfessionalId, Screen } from "@/lib/app-navigation";

export interface CardAction {
  label: string;
  to: Screen;
}

/** A card's title, as in the reference: "Your spa preferences". */
export function cardTitle(category: string): string {
  return `Your ${category.toLocaleLowerCase()} preferences`;
}

/** Opens "Your options" for a card, keeping the booking it is about. */
export function optionsAction(
  card: PreferenceCard,
  bookingId: BookingId | null,
  professionalId: ProfessionalId | null = null,
): CardAction {
  return {
    label: "See your options",
    to: { view: "matches", cardId: card.id, bookingId, professionalId },
  };
}
