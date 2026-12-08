import { Link } from "@tanstack/react-router";
import { CircleCheck } from "lucide-react";
import { useId, type ReactNode } from "react";

import type { PreferenceCard } from "@/data/sample";

import { cardTitle, type CardAction } from "./card-actions";
import { searchForScreen } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { SavedCard } from "./saved-card";
import { ScreenHeading } from "./screen-heading";
import { actionClass } from "./styles";

/**
 * The Preference Card as its own screen: one heading, the card (chips, preferred
 * professional, and the quotes under "Where these came from"), one primary action and at
 * most one secondary action.
 */
export function CardView({
  card,
  note,
  subtitle,
  primary,
  secondary,
}: {
  card: PreferenceCard;
  /** A short line above the heading, such as the saved confirmation. */
  note?: ReactNode;
  /** A short line under the heading. */
  subtitle?: ReactNode;
  primary: CardAction;
  secondary?: CardAction;
}) {
  const headingId = useId();
  return (
    <div className="space-y-5">
      {note}
      <div>
        <ScreenHeading id={headingId}>{cardTitle(card.category)}</ScreenHeading>
        {subtitle !== undefined ? (
          <p className="mt-2 text-base text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      <SavedCard card={card} labelledBy={headingId} />
      <div className="flex flex-col gap-3">
        <Link
          to="/"
          search={searchForScreen(primary.to)}
          className={cn(actionClass.primary, "w-full")}
        >
          {primary.label}
        </Link>
        {secondary !== undefined ? (
          <Link
            to="/"
            search={searchForScreen(secondary.to)}
            className={cn(actionClass.secondary, "w-full")}
          >
            {secondary.label}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** The small green confirmation shown above a card that was just saved. */
export function SavedNote() {
  return (
    <p
      role="status"
      className="inline-flex items-center gap-2 rounded-full bg-success-surface px-4 py-2 text-base font-medium text-success"
    >
      <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
      Preference Card saved
    </p>
  );
}
