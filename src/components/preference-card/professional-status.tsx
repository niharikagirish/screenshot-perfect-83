import { Star } from "lucide-react";

import type { SampleProfessional } from "@/data/sample";
import { useNow } from "@/hooks/use-now";
import {
  daysAgo,
  dayMonth,
  earliestSlot,
  relativeDay,
  timeOfDay,
  type Slot,
} from "@/lib/sample-availability";

import type { Booking } from "./booking-data";

/** "Today, 8 December · 6:30 PM", with the date and the time each kept on one line. */
export function SlotText({ slot, now }: { slot: Slot; now: Date }) {
  return (
    <>
      <span className="whitespace-nowrap">
        {relativeDay(slot.start, now)}, {dayMonth(slot.start)}
      </span>{" "}
      · <span className="whitespace-nowrap">{timeOfDay(slot.start)}</span>
    </>
  );
}

/** The synthetic past visit's date, relative to today ("Yesterday, 7 December"). */
export function VisitDate({ booking }: { booking: Booking }) {
  const now = useNow();
  if (now === null) return <span className="inline-block h-4 w-32" aria-hidden="true" />;
  const date = daysAgo(booking.daysAgo, now);
  return (
    <>
      {relativeDay(date, now)}, {dayMonth(date)}
    </>
  );
}

/** "Next available: Today, 9 December · 11:30 AM": the one slot a decision screen shows. */
export function NextAvailable({ professional }: { professional: SampleProfessional }) {
  const now = useNow();
  return (
    <>
      Next available:{" "}
      {now !== null ? (
        <span className="font-semibold">
          <SlotText slot={earliestSlot(professional.id, now)} now={now} />
        </span>
      ) : (
        // A span, not the block Skeleton: this sits inside a paragraph.
        <span
          aria-hidden="true"
          className="inline-block h-5 w-40 animate-pulse rounded-md bg-muted align-middle"
        />
      )}
    </>
  );
}

/** "★ 4.8", read as "4.8 out of 5". */
export function Rating({ professional }: { professional: SampleProfessional }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-lg font-medium">
      <Star aria-hidden="true" className="size-5 fill-current text-primary" />
      {professional.rating.toFixed(1)}
      <span className="sr-only"> out of 5</span>
    </span>
  );
}
