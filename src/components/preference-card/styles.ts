import { cn } from "@/lib/utils";

/**
 * Shared class names for the Preference Card screens. Actions are at least 44 px tall
 * (touch target) and show a clear 2 px focus ring on keyboard focus.
 */
const FOCUS_RING =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const ACTION_BASE = cn(
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold transition-colors",
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  FOCUS_RING,
);

export const actionClass = {
  primary: cn(ACTION_BASE, "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90"),
  secondary: cn(
    ACTION_BASE,
    "border border-border bg-card text-foreground shadow-xs hover:bg-secondary",
  ),
  quiet: cn(ACTION_BASE, "text-primary hover:bg-accent"),
  destructive: cn(
    ACTION_BASE,
    "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
  ),
} as const;

export const focusRingClass = FOCUS_RING;

/** A white surface on the warm background. */
export const surfaceClass = "rounded-2xl border border-border bg-card shadow-xs";
