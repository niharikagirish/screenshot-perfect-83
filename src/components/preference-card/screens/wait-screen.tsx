import { Link } from "@tanstack/react-router";
import { CalendarClock } from "lucide-react";

import { searchForScreen, searchForView, type BookingId } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { availabilityOf, findBooking, professionalFor } from "../booking-data";
import { SlotText } from "../professional-status";
import { ScreenHeading } from "../screen-heading";
import { actionClass, surfaceClass } from "../styles";

/**
 * Book again, "Wait for {name}": the professional's next sample slot, chosen as a
 * prototype selection only. Nothing is booked, so there is no booking confirmation.
 */
export function WaitScreen({ bookingId }: { bookingId: BookingId | null }) {
  const booking = findBooking(bookingId);
  const professional = booking === null ? null : professionalFor(booking);
  if (booking === null || professional === null) {
    return (
      <div className="space-y-4">
        <ScreenHeading>We couldn't find that booking</ScreenHeading>
        <Link
          to="/"
          search={searchForScreen({ view: "book-again", bookingId: null })}
          className={cn(actionClass.primary, "w-full")}
        >
          Book again
        </Link>
      </div>
    );
  }
  const { slot } = availabilityOf(professional);
  return (
    <div className="space-y-6">
      <div>
        <ScreenHeading>{professional.name}'s next available slot</ScreenHeading>
        <p className="mt-2 text-lg text-muted-foreground">
          You chose to wait for {professional.name}.
        </p>
      </div>
      <div className={cn(surfaceClass, "flex items-start gap-3 p-5 text-lg leading-snug")}>
        <CalendarClock aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
        <p>
          <span className="block font-semibold">{booking.service}</span>
          <span className="block">with {professional.name}</span>
          <span className="mt-1 block text-primary-strong">
            <SlotText availability={slot} />
          </span>
        </p>
      </div>
      <p role="status" className="rounded-xl bg-secondary p-4 text-base">
        Prototype selection only. Nothing has been booked, and this slot is sample data.
      </p>
      <Link to="/" search={searchForView("home")} className={cn(actionClass.primary, "w-full")}>
        Done
      </Link>
    </div>
  );
}
