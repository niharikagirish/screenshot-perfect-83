import { CalendarCheck2, CalendarX2 } from "lucide-react";

import type { SampleProfessional } from "@/data/sample";
import type { Availability } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { availabilityOf } from "./booking-data";

/** "Saturday 12 December · 10:00 AM", with the date and the time each kept on one line. */
export function SlotText({ availability }: { availability: string }) {
  return (
    <>
      {availability.split(" · ").map((part, index) => (
        <span key={part} className="whitespace-nowrap">
          {index > 0 ? " · " : ""}
          {part}
        </span>
      ))}
    </>
  );
}

/**
 * The professional from a past synthetic booking: a lavender "Available" panel with their
 * Saturday slot, or a pale-red callout with their next free slot when they aren't.
 */
export function ProfessionalStatus({
  professional,
  availability = null,
}: {
  professional: SampleProfessional;
  /** The prototype's test switch; null keeps the sample data. */
  availability?: Availability | null;
}) {
  const { status, slot } = availabilityOf(professional, availability);
  const available = status === "available";
  const Icon = available ? CalendarCheck2 : CalendarX2;
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl p-4 text-lg leading-snug",
        available ? "border-2 border-primary bg-highlight" : "bg-alert-surface text-alert",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn("mt-0.5 size-6 shrink-0", available ? "text-primary" : "text-alert")}
      />
      {available ? (
        <p>
          <span className="font-semibold">{professional.name} is available</span>
          <span className="block text-base text-primary-strong">
            <SlotText availability={slot} />
          </span>
        </p>
      ) : (
        <p>
          <span className="font-semibold">{professional.name} isn't available this Saturday.</span>
          <span className="block text-base">
            Next free: <SlotText availability={slot} />
          </span>
        </p>
      )}
    </div>
  );
}
