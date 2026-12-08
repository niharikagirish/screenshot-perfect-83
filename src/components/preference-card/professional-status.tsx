import { CalendarCheck2, CalendarClock } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { SampleProfessional } from "@/data/sample";
import { useNow } from "@/hooks/use-now";
import {
  daysAgo,
  dayMonth,
  earliestSlot,
  relativeDay,
  slotLabel,
  slotsFor,
  timeOfDay,
  usualSlot,
  type Slot,
} from "@/lib/sample-availability";
import { cn } from "@/lib/utils";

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

/** A professional's earliest sample slot, as plain text ("Next free: …"). */
export function NextFreeText({ professional }: { professional: SampleProfessional }) {
  const now = useNow();
  if (now === null) return <span className="inline-block h-4 w-40" aria-hidden="true" />;
  return (
    <>
      Next free: <SlotText slot={earliestSlot(professional.id, now)} now={now} />
    </>
  );
}

/**
 * Book again: is the booking's professional free? For the sample's unavailable scenario
 * (Priya), a calm note, never an error: she isn't free at the customer's usual time; here
 * are her earliest slot and her other slots in the next 48 hours.
 */
export function ProfessionalStatus({
  professional,
  unavailable,
}: {
  professional: SampleProfessional;
  /** Not free at the customer's usual (selected) time. */
  unavailable: boolean;
}) {
  const now = useNow();
  if (now === null) return <Skeleton className="h-28 w-full rounded-2xl" />;
  const slots = slotsFor(professional.id, now);
  const [earliest, ...others] = slots;
  if (earliest === undefined) return null;
  const Icon = unavailable ? CalendarClock : CalendarCheck2;
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl p-4 text-lg leading-snug",
        unavailable ? "bg-secondary text-foreground" : "border-2 border-primary bg-highlight",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-6 shrink-0",
          unavailable ? "text-muted-foreground" : "text-primary",
        )}
      />
      <div className="min-w-0 space-y-2">
        {unavailable ? (
          <p>
            <span className="block font-semibold">
              {professional.name} isn't available at your selected time.
            </span>
            <span className="block text-base text-muted-foreground">
              Your selected time: {slotLabel(usualSlot(now), now)}
            </span>
          </p>
        ) : (
          <p className="font-semibold">{professional.name} is available</p>
        )}
        <p>
          <span className="block text-base font-medium text-primary-strong">
            Earliest available
          </span>
          <span className="block font-semibold">
            <SlotText slot={earliest} now={now} />
          </span>
        </p>
        {others.length > 0 ? (
          <div>
            <p className="text-base text-muted-foreground">Other sample times</p>
            <ul className="mt-1 space-y-0.5 text-base" aria-label="Other sample times">
              {others.map((slot) => (
                <li key={slot.key}>
                  <SlotText slot={slot} now={now} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
