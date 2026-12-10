import { cn } from "@/lib/utils";

/**
 * Shared class names for the Preference Card screens. Actions are at least 44 px tall
 * (touch target) and show a clear 2 px focus ring on keyboard focus.
 */
const FOCUS_RING =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const ACTION_BASE = cn(
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-medium transition-colors",
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  FOCUS_RING,
);

export const actionClass = {
  // Disabled, the primary action is light grey (not a faded purple), so it clearly
  // can't be used yet; it turns purple as soon as it can.
  primary: cn(
    ACTION_BASE,
    "bg-primary text-primary-foreground shadow-xs hover:bg-primary-strong",
    "disabled:bg-[#E4E4E7] disabled:text-[#5F5E63] disabled:opacity-100 disabled:shadow-none",
  ),
  secondary: cn(
    ACTION_BASE,
    "border border-primary bg-card text-primary hover:bg-highlight hover:text-primary-strong",
  ),
  quiet: cn(ACTION_BASE, "text-muted-foreground hover:bg-secondary hover:text-foreground"),
  destructive: cn(
    ACTION_BASE,
    "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90",
  ),
} as const;

export const focusRingClass = FOCUS_RING;

/** A white card with a subtle light-grey border. */
export const surfaceClass = "rounded-2xl border border-border bg-card shadow-xs";
