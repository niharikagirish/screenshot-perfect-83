import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import { PAST_BOOKINGS } from "@/data/sample";
import { searchForScreen } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { professionalFor } from "./booking-data";
import { CategoryIcon } from "./category-icon";
import { NextFreeText, VisitDate } from "./professional-status";
import { focusRingClass, surfaceClass } from "./styles";

/** Synthetic past bookings as links to the given screen, with each professional's next slot. */
export function BookingList({ view }: { view: "booking" | "book-again" }) {
  return (
    <ul className="space-y-3">
      {PAST_BOOKINGS.map((booking) => {
        const professional = professionalFor(booking);
        return (
          <li key={booking.id}>
            <Link
              to="/"
              search={searchForScreen({ view, bookingId: booking.id })}
              className={cn(
                surfaceClass,
                "flex min-h-20 items-center gap-4 p-5 hover:bg-highlight",
                focusRingClass,
              )}
            >
              <CategoryIcon category={booking.category} />
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold">
                  {booking.service}
                  {professional !== null ? ` · ${professional.name}` : ""}
                </span>
                <span className="mt-0.5 block text-muted-foreground">
                  Last visit <VisitDate booking={booking} />
                </span>
                {professional !== null && view === "book-again" ? (
                  <span className="mt-0.5 block text-base text-primary-strong">
                    <NextFreeText professional={professional} />
                  </span>
                ) : null}
              </span>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
