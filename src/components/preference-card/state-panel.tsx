import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { ScreenHeading } from "./screen-heading";

/** `safety` is for complaints and low ratings: pale red icon, plus a short `alert` line. */
export type StateTone = "danger" | "neutral" | "ok" | "safety" | "warning";

export function StateIcon({ tone, children }: { tone: StateTone; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-14 items-center justify-center rounded-2xl [&_svg]:size-6",
        (tone === "danger" || tone === "safety") && "bg-alert-surface text-alert",
        tone === "neutral" && "bg-secondary text-muted-foreground",
        tone === "ok" && "bg-success-surface text-success",
        tone === "warning" && "bg-warning text-warning-foreground",
      )}
    >
      {children}
    </span>
  );
}

/** One layout for every outcome, empty and error state: icon, heading, explanation, actions. */
export function StatePanel({
  tone,
  icon,
  title,
  badge,
  alert,
  children,
  actions,
}: {
  tone: StateTone;
  icon: ReactNode;
  title: string;
  badge?: ReactNode;
  /** A short statement shown in red on pale red, as in the safety reference screen. */
  alert?: ReactNode;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <StateIcon tone={tone}>{icon}</StateIcon>
        {badge}
      </div>
      <div>
        <ScreenHeading>{title}</ScreenHeading>
        {alert !== undefined ? (
          <p className="mt-3 rounded-xl bg-alert-surface px-4 py-3 text-base leading-relaxed font-medium text-alert">
            {alert}
          </p>
        ) : null}
        <div className="mt-3 space-y-3 text-base leading-relaxed text-muted-foreground">
          {children}
        </div>
      </div>
      <div className="flex flex-col gap-3">{actions}</div>
    </div>
  );
}
