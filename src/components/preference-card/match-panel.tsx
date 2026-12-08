import { Link } from "@tanstack/react-router";
import { CalendarCheck2, Star } from "lucide-react";

import { useNow } from "@/hooks/use-now";
import { searchForScreen, type BookingId } from "@/lib/app-navigation";
import { earliestSlot } from "@/lib/sample-availability";
import { cn } from "@/lib/utils";

import type { Alternative } from "./alternatives";
import { SlotText } from "./professional-status";
import { actionClass, surfaceClass } from "./styles";

/** Alternatives with rating, earliest sample slot, a match count (only with a card) and a choice. */
export function MatchPanel({
  alternatives,
  total,
  bookingId,
}: {
  alternatives: readonly Alternative[];
  /** Preferences on the card; null without a card. */
  total: number | null;
  bookingId: BookingId | null;
}) {
  const now = useNow();
  return (
    <div className="space-y-4">
      <section aria-label="Matching professionals">
        {alternatives.length === 0 ? (
          <p className="text-lg text-muted-foreground">No one else matches your card yet.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {alternatives.map(({ professional, matched }) => (
              <li key={professional.id} className={cn(surfaceClass, "p-5")}>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xl font-semibold tracking-tight">{professional.name}</p>
                  <p className="inline-flex shrink-0 items-center gap-1 text-lg font-medium">
                    <Star aria-hidden="true" className="size-5 fill-current text-primary" />
                    {professional.rating.toFixed(1)}
                    <span className="sr-only"> out of 5</span>
                  </p>
                </div>
                {matched !== null && total !== null ? (
                  <p className="mt-2 inline-block rounded-full bg-success-surface px-3 py-1 font-medium text-success">
                    {matched} of {total} preferences match
                  </p>
                ) : null}
                <p className="mt-3 flex items-start gap-2 text-foreground">
                  <CalendarCheck2
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-success"
                  />
                  <span>
                    <span className="font-medium text-success">Earliest</span>{" "}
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
      <p className="text-sm text-muted-foreground">Sample professionals · Nothing is booked.</p>
    </div>
  );
}
