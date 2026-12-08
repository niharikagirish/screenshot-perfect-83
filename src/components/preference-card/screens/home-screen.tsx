import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarCheck,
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
import { actionClass, surfaceClass } from "../styles";

const SCENARIOS: {
  icon: LucideIcon;
  entry: string;
  title: string;
  proposed?: boolean;
  to: Screen;
}[] = [
  {
    icon: CalendarCheck,
    entry: "Entry A",
    title: "After service completion",
    // The most recent sample booking.
    to: { view: "booking", bookingId: "booking-spa" },
  },
  {
    icon: RotateCcw,
    entry: "Entry B",
    title: "Book again",
    to: { view: "book-again", bookingId: null },
  },
  {
    icon: Users,
    entry: "Entry C",
    title: "Your professionals",
    proposed: true,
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
          <span id="home-intro">Preference Card</span>
        </ScreenHeading>
        <p className="mt-3 text-lg text-muted-foreground">Tell us how you like it done.</p>
        <p className="mt-3 text-sm text-muted-foreground">
          These entry points represent different moments in the Urban Company app. They are brought
          together to make each journey easy to explore.
        </p>
      </section>

      {cardsState.status === "unavailable" || cardsState.status === "corrupted" ? (
        <StorageStatusBanner state={cardsState} />
      ) : null}

      <nav aria-label="Ways to start">
        <ul className="grid gap-4 lg:grid-cols-3">
          {SCENARIOS.map(({ icon: Icon, entry, title, proposed, to }) => (
            <li key={entry} className={cn(surfaceClass, "flex flex-col gap-4 bg-white p-5")}>
              <div className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground"
                >
                  <Icon className="size-7" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-medium text-muted-foreground">{entry}</p>
                  <h2 className="mt-0.5 text-xl font-semibold tracking-tight">{title}</h2>
                  {proposed === true ? (
                    <p className="mt-1 text-xs font-medium tracking-wide text-primary-strong uppercase">
                      Proposed feature
                    </p>
                  ) : null}
                </div>
              </div>
              <Link
                to="/"
                search={searchForScreen(to)}
                aria-label={`Explore journey: ${entry}, ${title}`}
                onClick={() => {
                  // Each journey from Home starts fresh.
                  flow.dispatch({ type: "reset" });
                  review.clear();
                  journey.set(NO_JOURNEY);
                }}
                className={cn(actionClass.primary, "mt-auto w-full")}
              >
                Explore journey
                <ArrowRight aria-hidden="true" />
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
