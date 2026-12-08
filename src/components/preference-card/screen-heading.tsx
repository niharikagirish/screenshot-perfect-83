import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The single h1 of a screen. When the screen changes, focus moves here so screen-reader
 * and keyboard users start at the top of the new screen.
 */
export function ScreenHeading({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <h1
      id={id}
      tabIndex={-1}
      data-screen-heading=""
      className={cn(
        "text-[1.75rem] leading-tight font-semibold tracking-tight text-balance text-foreground outline-none",
        className,
      )}
    >
      {children}
    </h1>
  );
}
