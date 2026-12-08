import { CalendarClock, Repeat, UserRound } from "lucide-react";

import { INITIAL_PREFERENCE_CARDS, type PreferenceCard, type PreferenceItem } from "@/data/sample";
import { cn } from "@/lib/utils";

import { CategoryIcon } from "./category-icon";
import { surfaceClass } from "./styles";

/** Still exactly a seeded sample card (not replaced or edited by the customer). */
function isSampleCard(card: PreferenceCard): boolean {
  const sample = INITIAL_PREFERENCE_CARDS.find((item) => item.id === card.id);
  return sample !== undefined && JSON.stringify(sample) === JSON.stringify(card);
}

type Slot = { item: PreferenceItem; kindLabel: string | null };

/** Everything on the card in display order: preferences, then when and how often. */
function slotsOf(card: PreferenceCard): Slot[] {
  return [
    ...card.preferences.map((item) => ({ item, kindLabel: null })),
    ...(card.timing !== null ? [{ item: card.timing, kindLabel: "When" }] : []),
    ...(card.frequency !== null ? [{ item: card.frequency, kindLabel: "How often" }] : []),
  ];
}

/**
 * Read-only view of a saved card: compact lavender chips for what to do and the preferred
 * professional on a separate line. Each chip's source words stay in the saved data for
 * traceability, but aren't shown, to keep the card simple.
 */
export function SavedCard({
  card,
  labelledBy,
}: {
  card: PreferenceCard;
  /** On a screen whose own heading names the card: omit the card's header and use that. */
  labelledBy?: string;
}) {
  const headingId = labelledBy ?? `card-${card.id}-heading`;
  const slots = slotsOf(card);
  const count = card.preferences.length;

  return (
    <article aria-labelledby={headingId} className={cn(surfaceClass, "p-5")}>
      {labelledBy === undefined ? (
        <div className="mb-4 flex items-start gap-3">
          <CategoryIcon category={card.category} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 id={headingId} className="text-lg leading-snug font-semibold tracking-tight">
                Your {card.category.toLocaleLowerCase()} preferences
              </h2>
              {isSampleCard(card) ? (
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                  Sample card
                </span>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">
              {count === 1 ? "1 preference" : `${count} preferences`}
              {card.timing !== null ? " · when" : ""}
              {card.frequency !== null ? " · how often" : ""}
            </p>
          </div>
        </div>
      ) : null}

      {slots.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Preferences">
          {slots.map(({ item, kindLabel }) => (
            <li
              key={item.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-base leading-snug font-medium text-accent-foreground"
            >
              {kindLabel === "When" ? (
                <CalendarClock aria-hidden="true" className="size-4 shrink-0" />
              ) : kindLabel === "How often" ? (
                <Repeat aria-hidden="true" className="size-4 shrink-0" />
              ) : null}
              {kindLabel !== null ? <span className="sr-only">{kindLabel}: </span> : null}
              {item.label}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No preferences on this card yet.</p>
      )}

      {card.preferredProfessional !== null ? (
        <p className="mt-5 flex items-center gap-2 border-t border-border pt-4 text-lg text-muted-foreground">
          <UserRound aria-hidden="true" className="size-5 shrink-0" />
          <span>
            Preferred professional:{" "}
            <span className="font-semibold text-foreground">{card.preferredProfessional.name}</span>
          </span>
        </p>
      ) : null}
    </article>
  );
}
