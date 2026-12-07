import { CalendarClock, Repeat, UserRound } from "lucide-react";

import { INITIAL_PREFERENCE_CARDS, type PreferenceCard, type PreferenceItem } from "@/data/sample";
import { cn } from "@/lib/utils";

import { CategoryIcon } from "./category-icon";
import { surfaceClass } from "./styles";

const SAMPLE_CARD_IDS = new Set(INITIAL_PREFERENCE_CARDS.map((card) => card.id));

function isSampleCard(card: PreferenceCard): boolean {
  return SAMPLE_CARD_IDS.has(card.id);
}

/**
 * One preference with its origin. An AI-derived preference always shows the customer's
 * exact words it came from; a customer-added one says so.
 */
function PreferenceLine({ item }: { item: PreferenceItem }) {
  const hasQuote = item.quote.trim().length > 0;
  return (
    <>
      <span className="block font-medium text-foreground">{item.label}</span>
      {item.source === "ai" || hasQuote ? (
        <span className="mt-0.5 block text-sm text-muted-foreground">
          <span className="sr-only">Your words: </span>
          <q className="italic">{item.quote}</q>
        </span>
      ) : (
        <span className="mt-0.5 block text-sm text-muted-foreground">Added by you</span>
      )}
    </>
  );
}

function SlotRow({
  icon: Icon,
  title,
  item,
}: {
  icon: typeof CalendarClock;
  title: string;
  item: PreferenceItem;
}) {
  return (
    <div className="flex gap-3">
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
      <div>
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {title}
        </p>
        <PreferenceLine item={item} />
      </div>
    </div>
  );
}

/** Read-only view of a saved card. */
export function SavedCard({ card }: { card: PreferenceCard }) {
  const headingId = `card-${card.id}-heading`;
  const count = card.preferences.length;

  return (
    <article aria-labelledby={headingId} className={cn(surfaceClass, "p-5")}>
      <div className="flex items-start gap-3">
        <CategoryIcon category={card.category} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 id={headingId} className="text-lg leading-snug font-semibold tracking-tight">
              {card.category}
            </h2>
            {isSampleCard(card) ? (
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                Sample card
              </span>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            {count === 1 ? "1 preference" : `${count} preferences`}
          </p>
        </div>
      </div>

      {count > 0 ? (
        <ul className="mt-4 space-y-3 border-t border-border pt-4">
          {card.preferences.map((item) => (
            <li key={item.id} className="text-[0.9375rem] leading-snug">
              <PreferenceLine item={item} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">
          No preferences on this card yet.
        </p>
      )}

      {card.timing !== null || card.frequency !== null ? (
        <div className="mt-4 space-y-3 border-t border-border pt-4 text-[0.9375rem] leading-snug">
          {card.timing !== null ? (
            <SlotRow icon={CalendarClock} title="When" item={card.timing} />
          ) : null}
          {card.frequency !== null ? (
            <SlotRow icon={Repeat} title="How often" item={card.frequency} />
          ) : null}
        </div>
      ) : null}

      {card.preferredProfessional !== null ? (
        <p className="mt-4 flex items-center gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
          <UserRound aria-hidden="true" className="size-4 shrink-0" />
          <span>Linked to {card.preferredProfessional.name} (optional)</span>
        </p>
      ) : null}
    </article>
  );
}
