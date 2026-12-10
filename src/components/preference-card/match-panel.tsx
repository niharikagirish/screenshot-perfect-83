import { Link } from "@tanstack/react-router";
import { CalendarCheck2, Star } from "lucide-react";

import { useNow } from "@/hooks/use-now";
import { searchForScreen, type BookingId, type ProfessionalId } from "@/lib/app-navigation";
import { earliestSlot } from "@/lib/sample-availability";
import { cn } from "@/lib/utils";

import type { Alternative } from "./alternatives";
import { SlotText } from "./professional-status";
import { actionClass, surfaceClass } from "./styles";

/** Alternatives with rating, a genuine match count, any conflicts, the next slot and a choice. */
export function MatchPanel({
  alternatives,
  total,
  bookingId,
  returnTo = null,
  showMatches = true,
}: {
  alternatives: readonly Alternative[];
  /** Preferences on the card. */
  total: number;
  bookingId: BookingId | null;
  /** Opened from "Your professionals": Back from the selector returns there. */
  returnTo?: ProfessionalId | null;
  /** False for Book again's "Skip": everyone available, with no "x of y match" labels. */
  showMatches?: boolean;
}) {
  const now = useNow();
  return (
    <div className="space-y-4">
      <section aria-label={showMatches ? "Matching professionals" : "Available professionals"}>
        {alternatives.length === 0 ? (
          <p className="text-lg text-muted-foreground">
            No other professional offers this service yet.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {alternatives.map(({ professional, matched, conflicts }) => (
              <li key={professional.id} className={cn(surfaceClass, "p-5")}>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xl font-semibold tracking-tight">{professional.name}</p>
                  <p className="inline-flex shrink-0 items-center gap-1 text-lg font-medium">
                    <Star aria-hidden="true" className="size-5 fill-current text-primary" />
                    {professional.rating.toFixed(1)}
                    <span className="sr-only"> out of 5</span>
                  </p>
                </div>
                {showMatches ? (
                  <p
                    className={cn(
                      "mt-2 inline-block rounded-full px-3 py-1 font-medium",
                      matched > 0
                        ? "bg-success-surface text-success"
                        : "bg-secondary text-foreground",
                    )}
                  >
                    {matched} of {total} preferences match
                  </p>
                ) : null}
                {showMatches && conflicts.length > 0 ? (
                  <p className="mt-2 text-base">
                    <span className="font-medium">Doesn't fit: </span>
                    {conflicts.join(", ")}
                  </p>
                ) : null}
                <p className="mt-3 flex items-start gap-2 text-foreground">
                  <CalendarCheck2
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-success"
                  />
                  <span>
                    <span className="font-medium text-success">Next available:</span>{" "}
                    {now !== null ? (
                      <SlotText slot={earliestSlot(professional.id, now)} now={now} />
                    ) : null}
                  </span>
                </p>
                <Link
                  to="/"
                  search={searchForScreen({
                    view: "choose",
                    professionalId: professional.id,
                    bookingId,
                    returnTo,
                  })}
                  className={cn(actionClass.secondary, "mt-4 w-full")}
                >
                  Choose a time with {professional.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-sm text-muted-foreground">Prototype only · Nothing is booked.</p>
    </div>
  );
}
