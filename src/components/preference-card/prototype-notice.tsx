import { FlaskConical } from "lucide-react";

/** Always-visible strip: this is a concept prototype, not a real service. */
export function PrototypeNotice() {
  return (
    <div
      role="note"
      aria-label="Prototype notice"
      className="border-b border-border bg-secondary text-secondary-foreground"
    >
      <p className="mx-auto flex w-full max-w-md items-center justify-center gap-2 px-4 py-2 text-center text-[0.8125rem] leading-snug sm:max-w-lg">
        <FlaskConical aria-hidden="true" className="size-4 shrink-0 text-primary" />
        <span>
          <span className="font-semibold">Concept prototype</span> · synthetic data · no real
          bookings
        </span>
      </p>
    </div>
  );
}
