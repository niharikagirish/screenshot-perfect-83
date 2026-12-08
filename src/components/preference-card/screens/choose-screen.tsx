import { Link } from "@tanstack/react-router";
import { CalendarCheck2, Star } from "lucide-react";
import { useId, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/use-now";
import type { SampleProfessional } from "@/data/sample";
import {
  searchForScreen,
  searchForView,
  type BookingId,
  type ProfessionalId,
} from "@/lib/app-navigation";
import {
  dayKey,
  dayMonth,
  findSlot,
  relativeDay,
  slotLabel,
  slotsByDay,
  slotsFor,
  timeOfDay,
  type Slot,
} from "@/lib/sample-availability";
import { cn } from "@/lib/utils";

import { useApp } from "../app-context";
import { professionalById, serviceFor } from "../booking-data";
import { ScreenHeading } from "../screen-heading";
import { actionClass, focusRingClass, surfaceClass } from "../styles";

const CHOICE_BASE = cn(
  "inline-flex min-h-12 flex-col items-center justify-center rounded-xl border px-4 py-2 text-base font-medium transition-colors",
  focusRingClass,
);

function choiceClass(selected: boolean): string {
  return cn(
    CHOICE_BASE,
    selected
      ? "border-primary bg-primary text-primary-foreground"
      : "border-border bg-card text-foreground hover:bg-highlight",
  );
}

/**
 * A simple date and time selector over a professional's slots: dates as small buttons
 * (the next available slot's date open first), that date's times underneath, and the next
 * available slot highlighted and labelled "Next available". Any slot can be chosen; nothing
 * is selected for the customer.
 */
export function SlotPicker({
  slots,
  now,
  selectedKey,
  onSelect,
}: {
  slots: readonly Slot[];
  now: Date;
  selectedKey: string | null;
  onSelect: (slot: Slot) => void;
}) {
  const groups = slotsByDay(slots);
  const earliestKey = slots[0]?.key ?? null;
  const selected = slots.find((slot) => slot.key === selectedKey) ?? null;
  const [day, setDay] = useState<string | null>(
    selected !== null ? dayKey(selected.start) : (groups[0]?.day ?? null),
  );
  const current = groups.find((group) => group.day === day) ?? groups[0];
  const dateLabelId = useId();
  const timeLabelId = useId();
  if (current === undefined) return null;

  return (
    <div className="space-y-5">
      <div>
        <p id={dateLabelId} className="font-semibold">
          Date
        </p>
        <div role="radiogroup" aria-labelledby={dateLabelId} className="mt-2 flex flex-wrap gap-2">
          {groups.map((group) => {
            const first = group.slots[0];
            if (first === undefined) return null;
            const isCurrent = group.day === current.day;
            return (
              <button
                key={group.day}
                type="button"
                role="radio"
                aria-checked={isCurrent}
                onClick={() => setDay(group.day)}
                className={choiceClass(isCurrent)}
              >
                <span>{relativeDay(first.start, now)}</span>
                <span className={cn("text-sm", isCurrent ? "" : "text-muted-foreground")}>
                  {dayMonth(first.start)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p id={timeLabelId} className="font-semibold">
          Time
        </p>
        <div role="radiogroup" aria-labelledby={timeLabelId} className="mt-2 flex flex-wrap gap-2">
          {current.slots.map((slot) => {
            const isSelected = slot.key === selectedKey;
            const isEarliest = slot.key === earliestKey;
            return (
              <button
                key={slot.key}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelect(slot)}
                className={cn(
                  choiceClass(isSelected),
                  isEarliest && !isSelected ? "border-2 border-primary" : "",
                )}
              >
                <span>{timeOfDay(slot.start)}</span>
                {isEarliest ? (
                  <span className={cn("text-xs", isSelected ? "" : "text-primary-strong")}>
                    Next available
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * The booking step: the selector, the customer's selection once they made one, and one
 * Continue to the prototype confirmation. Used by the "Choose a time" screen and inline on
 * a professional's screen in "Your professionals".
 */
export function SlotSelector({
  professional,
  bookingId,
  returnTo = null,
  initialKey = null,
}: {
  professional: SampleProfessional;
  bookingId: BookingId | null;
  /** Opened from "Your professionals": the confirmation's Back returns there. */
  returnTo?: ProfessionalId | null;
  initialKey?: string | null;
}) {
  const { go } = useApp();
  const now = useNow();
  const [selectedKey, setSelectedKey] = useState<string | null>(initialKey);
  if (now === null) return <Skeleton className="h-48 w-full rounded-2xl" />;
  const slots = slotsFor(professional.id, now);
  const selected = slots.find((slot) => slot.key === selectedKey) ?? null;

  return (
    <div className="space-y-5">
      <SlotPicker
        slots={slots}
        now={now}
        selectedKey={selected?.key ?? null}
        onSelect={(slot) => setSelectedKey(slot.key)}
      />
      {/* Announced once the customer picks a time; nothing is shown as selected before. */}
      <p role="status" className="min-h-7 text-lg">
        {selected !== null ? (
          <>
            <span className="font-semibold">Selected: </span>
            {slotLabel(selected, now)}
          </>
        ) : null}
      </p>
      <div className="space-y-3">
        <button
          type="button"
          disabled={selected === null}
          onClick={() => {
            if (selected === null) return;
            go({
              view: "appointment",
              professionalId: professional.id,
              slotKey: selected.key,
              bookingId,
              returnTo,
            });
          }}
          className={cn(actionClass.primary, "w-full")}
        >
          Continue
        </button>
        <p className="text-center text-base text-muted-foreground">Nothing is booked yet.</p>
      </div>
    </div>
  );
}

/** "Choose a time with {name}": the date and time selector on its own screen. */
export function ChooseScreen({
  professionalId,
  bookingId,
  slotKey,
  returnTo,
}: {
  professionalId: string | null;
  bookingId: BookingId | null;
  slotKey: string | null;
  returnTo: ProfessionalId | null;
}) {
  const professional = professionalById(professionalId);
  if (professional === null) return <MissingProfessional />;
  return (
    <div className="space-y-6">
      <div>
        <ScreenHeading>Choose a time with {professional.name}</ScreenHeading>
        <p className="mt-2 text-lg text-muted-foreground">{serviceFor(professional)}</p>
      </div>
      <SlotSelector
        professional={professional}
        bookingId={bookingId}
        returnTo={returnTo}
        initialKey={slotKey}
      />
    </div>
  );
}

/** The prototype confirmation: who, which date, which time. No appointment is made. */
export function AppointmentScreen({
  professionalId,
  slotKey,
  bookingId,
  returnTo,
}: {
  professionalId: string | null;
  slotKey: string | null;
  bookingId: BookingId | null;
  returnTo: ProfessionalId | null;
}) {
  const now = useNow();
  const professional = professionalById(professionalId);
  if (professional === null) return <MissingProfessional />;
  if (now === null) {
    return (
      <div className="space-y-5">
        <ScreenHeading>Time selected</ScreenHeading>
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
    );
  }
  const slot = slotKey === null ? null : findSlot(professional.id, slotKey, now);
  if (slot === null) {
    // Passed, or never one of this professional's sample slots: never confirm it.
    return (
      <div className="space-y-5">
        <ScreenHeading>That time is no longer available</ScreenHeading>
        <p className="text-lg text-muted-foreground">
          Please choose another time with {professional.name}.
        </p>
        <Link
          to="/"
          search={searchForScreen({
            view: "choose",
            professionalId: professional.id,
            bookingId,
            returnTo,
          })}
          className={cn(actionClass.primary, "w-full")}
        >
          Choose another time
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <ScreenHeading>Time selected</ScreenHeading>
      <div className={cn(surfaceClass, "flex items-start gap-3 p-5 text-lg leading-snug")}>
        <CalendarCheck2 aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
        <dl className="min-w-0 space-y-2">
          <div>
            <dt className="text-base text-muted-foreground">Professional</dt>
            <dd className="flex items-center gap-2 font-semibold">
              {professional.name}
              <span className="inline-flex items-center gap-1 text-base font-medium">
                <Star aria-hidden="true" className="size-4 fill-current text-primary" />
                {professional.rating.toFixed(1)}
                <span className="sr-only"> out of 5</span>
              </span>
            </dd>
            <dd className="text-base">{serviceFor(professional)}</dd>
          </div>
          <div>
            <dt className="text-base text-muted-foreground">Date</dt>
            <dd className="font-semibold">
              {relativeDay(slot.start, now)}, {dayMonth(slot.start)}
            </dd>
          </div>
          <div>
            <dt className="text-base text-muted-foreground">Time</dt>
            <dd className="font-semibold">{timeOfDay(slot.start)}</dd>
          </div>
        </dl>
      </div>
      <p role="status" className="rounded-xl bg-secondary p-4 text-base">
        Prototype only. No appointment has been booked.
      </p>
      <Link to="/" search={searchForView("home")} className={cn(actionClass.primary, "w-full")}>
        Done
      </Link>
    </div>
  );
}

function MissingProfessional() {
  return (
    <div className="space-y-4">
      <ScreenHeading>We couldn't find that professional</ScreenHeading>
      <Link to="/" search={searchForView("home")} className={cn(actionClass.primary, "w-full")}>
        Back to home
      </Link>
    </div>
  );
}
