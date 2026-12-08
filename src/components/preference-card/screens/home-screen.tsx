import { Link } from "@tanstack/react-router";
import { CalendarCheck, ChevronRight, RotateCcw, Users, type LucideIcon } from "lucide-react";

import { searchForScreen, type Screen } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { ScreenHeading } from "../screen-heading";
import { StorageStatusBanner } from "../storage-status-banner";
import { NO_JOURNEY, useApp } from "../app-context";
import { focusRingClass, surfaceClass } from "../styles";

const SCENARIOS: { icon: LucideIcon; title: string; body: string; to: Screen }[] = [
  {
    icon: CalendarCheck,
    title: "After a recent booking",
    body: "Rate your visit and save what you liked.",
    // The most recent sample booking.
    to: { view: "booking", bookingId: "booking-spa" },
  },
  {
    icon: RotateCcw,
    title: "Book again",
    body: "Find someone who'll do it your way.",
    to: { view: "book-again", bookingId: null },
  },
  {
    icon: Users,
    title: "Your professionals",
    body: "See who has a Preference Card.",
    to: { view: "professionals" },
  },
];

export function HomeScreen() {
  const { cards, flow, review, journey } = useApp();
  const cardsState = cards.state;
  return (
    <div className="space-y-8">
      <section aria-labelledby="home-intro">
        <ScreenHeading className="text-[2rem]/[1.15] sm:text-[2.5rem]/[1.15]">
          <span id="home-intro">Tell us how you like it done.</span>
        </ScreenHeading>
      </section>

      {cardsState.status === "unavailable" || cardsState.status === "corrupted" ? (
        <StorageStatusBanner state={cardsState} />
      ) : null}

      <nav aria-label="Ways to start">
        <ul className="grid gap-4 lg:grid-cols-3">
          {SCENARIOS.map(({ icon: Icon, title, body, to }) => (
            <li key={title} className="flex">
              <Link
                to="/"
                search={searchForScreen(to)}
                onClick={() => {
                  // Each journey from Home starts fresh.
                  flow.dispatch({ type: "reset" });
                  review.clear();
                  journey.set(NO_JOURNEY);
                }}
                className={cn(
                  surfaceClass,
                  "flex w-full items-center gap-4 p-5 hover:bg-highlight lg:flex-col lg:items-start",
                  focusRingClass,
                )}
              >
                <span
                  aria-hidden="true"
                  className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground"
                >
                  <Icon className="size-7" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xl font-semibold tracking-tight">{title}</span>
                  <span className="mt-1 block text-muted-foreground">{body}</span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-6 shrink-0 text-muted-foreground lg:hidden"
                />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
