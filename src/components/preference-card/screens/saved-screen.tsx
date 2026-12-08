import type { BookingId } from "@/lib/app-navigation";

import { useApp } from "../app-context";
import { optionsAction } from "../card-actions";
import { CardView, SavedNote } from "../card-view";
import { WithSavedCard } from "./card-screen";

/**
 * After a save, in one screen: "Preference Card saved", the card as it really is in
 * storage, and one action. Book again and "Your professionals" continue to your options;
 * after a recent booking, Done.
 */
export function SavedScreen({
  cardId,
  bookingId,
}: {
  cardId: string | null;
  bookingId: BookingId | null;
}) {
  // From "Your professionals", Your options keeps the professional for Back.
  const { journey, lastSave } = useApp();
  return (
    <WithSavedCard cardId={cardId}>
      {(card) => (
        <CardView
          card={card}
          // "Preference Card saved" only after this session's save of this card succeeded.
          note={lastSave !== null && lastSave.cardId === card.id ? <SavedNote /> : undefined}
          primary={
            bookingId !== null
              ? optionsAction(card, bookingId, journey.professionalId)
              : { label: "Done", to: { view: "home" } }
          }
        />
      )}
    </WithSavedCard>
  );
}
