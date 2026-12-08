import { CalendarCheck2, Star } from "lucide-react";

import { SAMPLE_PROFESSIONALS, type PreferenceCard } from "@/data/sample";
import { matchProfessionals } from "@/lib/preference-matching";
import { cn } from "@/lib/utils";

import { SlotText } from "./professional-status";
import { surfaceClass } from "./styles";

/** Alternatives shown, so the list stays easy to scan. */
const MAX_ALTERNATIVES = 2;

/**
 * Up to two sample professionals whose profiles mention the card's preferences, from the
 * existing matcher, unchanged. Nothing is booked or assigned. `excludeId` only hides the
 * professional already shown above as the customer's own; it is never an input to matching.
 */
export function MatchPanel({
  card,
  excludeId = null,
}: {
  card: PreferenceCard;
  excludeId?: string | null;
}) {
  const total = card.preferences.length;
  const matches = matchProfessionals(card, SAMPLE_PROFESSIONALS)
    .filter((match) => match.professional.id !== excludeId)
    .slice(0, MAX_ALTERNATIVES);

  return (
    <div className="space-y-4">
      <section aria-label="Matching professionals">
        {matches.length === 0 ? (
          <p className="text-lg text-muted-foreground">No one else matches your card yet.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {matches.map(({ professional, matchedPreferences }) => (
              <li key={professional.id} className={cn(surfaceClass, "p-5")}>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xl font-semibold tracking-tight">{professional.name}</p>
                  <p className="inline-flex shrink-0 items-center gap-1 text-lg font-medium">
                    <Star aria-hidden="true" className="size-5 fill-current text-primary" />
                    {professional.rating.toFixed(1)}
                    <span className="sr-only"> out of 5</span>
                  </p>
                </div>
                <p className="mt-2 inline-block rounded-full bg-success-surface px-3 py-1 font-medium text-success">
                  {matchedPreferences.length} of {total} preferences match
                </p>
                <p className="mt-3 flex items-start gap-2 text-foreground">
                  <CalendarCheck2
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-success"
                  />
                  <span>
                    <span className="font-medium text-success">Free</span>{" "}
                    <SlotText availability={professional.availability} />
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-sm text-muted-foreground">Sample professionals · Nothing is booked.</p>
    </div>
  );
}
