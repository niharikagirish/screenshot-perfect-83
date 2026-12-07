import { Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  ChevronRight,
  Layers,
  MessageSquareText,
  PenLine,
  Quote,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { PreferenceCardsState } from "@/hooks/use-preference-cards";
import { searchForView } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

import { CategoryIcon } from "../category-icon";
import { ScreenHeading } from "../screen-heading";
import { StorageStatusBanner } from "../storage-status-banner";
import { actionClass, surfaceClass } from "../styles";

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: PenLine,
    title: "Say it your way",
    body: "Describe how you like a service done, in your own words.",
  },
  {
    icon: Quote,
    title: "Check every line",
    body: "We pick out only what you actually said and show your exact words. Nothing is kept until you confirm it.",
  },
  {
    icon: Layers,
    title: "Ready for next time",
    body: "Your card is about the service, not one person, so it can help any professional.",
  },
];

/**
 * The ways into the prototype. They are listed so the journey is clear, but none can be
 * opened until it is built: they render as plain text, never as buttons or links.
 */
const SCENARIOS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: CalendarCheck,
    title: "After a recent booking",
    body: "Rate a sample visit and say what to keep or change.",
  },
  {
    icon: MessageSquareText,
    title: "Describe a preference",
    body: "Pick a service and tell us how you like it.",
  },
  {
    icon: RotateCcw,
    title: "Book again",
    body: "See how your card helps when a past professional isn't free.",
  },
];

function CardsSummary({ state }: { state: PreferenceCardsState }) {
  if (state.status === "loading") {
    return (
      <div className={cn(surfaceClass, "p-5")} aria-busy="true">
        <span className="sr-only">Loading your saved cards…</span>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-3 h-4 w-56" />
        <Skeleton className="mt-5 h-12 w-full rounded-xl" />
      </div>
    );
  }

  if (state.status !== "ready") return <StorageStatusBanner state={state} />;

  const { cards } = state;
  const categories = [...new Set(cards.map((card) => card.category))];

  return (
    <div className={cn(surfaceClass, "p-5")}>
      <p className="text-lg font-semibold tracking-tight">
        {cards.length === 0
          ? "No cards yet"
          : cards.length === 1
            ? "1 card saved"
            : `${cards.length} cards saved`}
      </p>
      <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">
        {cards.length === 0
          ? "Cards you save will appear here."
          : "Kept in this browser only. Nothing is sent to a professional."}
      </p>

      {categories.length > 0 ? (
        <ul aria-label="Services with a card" className="mt-4 flex flex-wrap gap-2">
          {categories.map((category) => (
            <li
              key={category}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-background py-1 pr-3 pl-1 text-sm font-medium"
            >
              <CategoryIcon category={category} className="size-7 rounded-full" />
              {category}
            </li>
          ))}
        </ul>
      ) : null}

      <Link
        to="/"
        search={searchForView("cards")}
        className={cn(actionClass.secondary, "mt-5 w-full justify-between")}
      >
        View your cards
        <ChevronRight aria-hidden="true" />
      </Link>
    </div>
  );
}

export function HomeScreen({ cardsState }: { cardsState: PreferenceCardsState }) {
  return (
    <div className="space-y-10">
      <section aria-labelledby="home-intro">
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">
          Preference Card
        </p>
        <ScreenHeading className="mt-2 text-[2rem]/[1.15] sm:text-[2.25rem]/[1.15]">
          <span id="home-intro">Tell us once how you like it done.</span>
        </ScreenHeading>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-muted-foreground">
          Your Preference Card remembers how you like a home service done, using your own words, so
          you don't have to explain it again.
        </p>
      </section>

      <section aria-labelledby="how-it-works">
        <h2 id="how-it-works" className="text-lg font-semibold tracking-tight">
          How it works
        </h2>
        <ol className="mt-4 space-y-4">
          {STEPS.map(({ icon: Icon, title, body }, index) => (
            <li key={title} className="flex gap-4">
              <span
                aria-hidden="true"
                className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground"
              >
                <Icon className="size-5" />
              </span>
              <div>
                <p className="font-semibold">
                  <span className="sr-only">Step {index + 1}: </span>
                  {title}
                </p>
                <p className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="your-cards">
        <h2 id="your-cards" className="text-lg font-semibold tracking-tight">
          Your cards
        </h2>
        <div className="mt-4">
          <CardsSummary state={cardsState} />
        </div>
      </section>

      <section aria-labelledby="scenarios">
        <h2 id="scenarios" className="text-lg font-semibold tracking-tight">
          Ways to try it
        </h2>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">
          These sample journeys are being built and will open here soon.
        </p>
        <ul className="mt-4 space-y-3">
          {SCENARIOS.map(({ icon: Icon, title, body }) => (
            <li key={title} className={cn(surfaceClass, "flex items-start gap-4 p-4")}>
              <span
                aria-hidden="true"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground"
              >
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{title}</p>
                <p className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted-foreground">
                  {body}
                </p>
                <p className="mt-2 inline-flex rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                  Coming soon
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
