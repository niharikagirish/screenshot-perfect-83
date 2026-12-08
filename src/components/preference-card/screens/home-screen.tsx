import { Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  ChevronRight,
  History,
  RotateCcw,
  Users,
  type LucideIcon,
} from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

import { searchForScreen, type Screen } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { ScreenHeading } from "../screen-heading";
import { StorageStatusBanner } from "../storage-status-banner";
import { NO_JOURNEY, useApp } from "../app-context";
import { actionClass, focusRingClass, surfaceClass } from "../styles";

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
  const { cards, flow, review, journey, notice } = useApp();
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

      <div className="flex flex-col items-center gap-2 border-t border-border pt-6">
        {notice !== null && notice.view === "home" ? (
          <p role="status" className="font-medium text-success">
            {notice.text}
          </p>
        ) : null}
        <ResetDemo />
      </div>
    </div>
  );
}

/**
 * For evaluators: back to the original sample data, only after confirmation. Never
 * automatic: returning to Home alone changes nothing.
 */
function ResetDemo() {
  const { resetDemo, go } = useApp();
  return (
    <AlertDialog>
      <AlertDialogTrigger className={cn(actionClass.quiet, "text-base")}>
        <History aria-hidden="true" />
        Reset demo
      </AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Reset the demo?</AlertDialogTitle>
          <AlertDialogDescription>
            Cards you created or edited are removed, and the original sample cards come back.
            Unfinished journeys and selected times are cleared. Sample professionals, bookings and
            availability stay as they are.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel className={cn(actionClass.secondary, "mt-0")}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            className={actionClass.primary}
            onClick={() => {
              resetDemo();
              go({ view: "home" }, { replace: true });
            }}
          >
            Reset demo
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
