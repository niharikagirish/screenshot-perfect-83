import { Link } from "@tanstack/react-router";
import { CircleCheck } from "lucide-react";

import {
  searchForScreen,
  type BookingId,
  type ProfessionalId,
  type Screen,
} from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { CardView } from "../card-view";
import { SavedCard } from "../saved-card";
import { ScreenHeading } from "../screen-heading";
import { actionClass } from "../styles";
import { WithSavedCard } from "./card-screen";

/**
 * Where Done goes after a save: "Your professionals" back to the list, Book again on to
 * Your options for the booking, and after a recent booking, Home.
 */
export function doneTarget(
  cardId: string,
  bookingId: BookingId | null,
  professionalId: ProfessionalId | null,
): Screen {
  if (professionalId !== null) return { view: "professionals" };
  if (bookingId !== null) return { view: "matches", cardId, bookingId };
  return { view: "home" };
}

/**
 * The confirmation after a real extraction and a confirmed save: "Preference Card saved",
 * the card as it is in storage (title, chips, preferred professional) and one Done button.
 * It is shown only when this session's save of this card succeeded; opened any other way
 * (a refresh, a pasted link), the screen shows the card itself without claiming a save.
 */
export function SavedScreen({
  cardId,
  bookingId,
  professionalId,
}: {
  cardId: string | null;
  bookingId: BookingId | null;
  professionalId: ProfessionalId | null;
}) {
  const { lastSave } = useApp();
  return (
    <WithSavedCard cardId={cardId}>
      {(card) => {
        const done = { label: "Done", to: doneTarget(card.id, bookingId, professionalId) };
        if (lastSave === null || lastSave.cardId !== card.id) {
          return <CardView card={card} primary={done} />;
        }
        return (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <CircleCheck aria-hidden="true" className="size-8 shrink-0 text-success" />
              <ScreenHeading>Preference Card saved</ScreenHeading>
            </div>
            <SavedCard card={card} />
            <Link
              to="/"
              search={searchForScreen(done.to)}
              className={cn(actionClass.primary, "w-full")}
            >
              Done
            </Link>
          </div>
        );
      }}
    </WithSavedCard>
  );
}
