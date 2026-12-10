import { MousePointerClick } from "lucide-react";
import { useId } from "react";

import { Textarea } from "@/components/ui/textarea";
import { MAX_MESSAGE_LENGTH } from "@/lib/extraction-contract";
import { cn } from "@/lib/utils";

import { focusRingClass } from "./styles";

/** The count appears only near the limit, so it doesn't distract the rest of the time. */
const SHOW_COUNT_FROM = Math.floor(MAX_MESSAGE_LENGTH * 0.8);

/** A short hint inside the empty text box. */
const PLACEHOLDER = "Type in your own words";

/**
 * The customer's own words: one short instruction as the label, a large text box, and one
 * or two optional example phrases beneath it. Tapping an example fills the box.
 */
export function MessageField({
  label,
  examples,
  value,
  onChange,
  error,
}: {
  label: string;
  /** Optional shortcuts shown under the box. */
  examples: readonly string[];
  value: string;
  onChange: (value: string) => void;
  error: string | null;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const countId = `${id}-count`;
  const exampleId = `${id}-example`;
  const showCount = value.length >= SHOW_COUNT_FROM;
  const describedBy =
    [error !== null ? errorId : null, showCount ? countId : null]
      .filter((part) => part !== null)
      .join(" ") || undefined;

  return (
    <div>
      <label htmlFor={id} className="block text-lg font-medium">
        {label}
      </label>
      <Textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={MAX_MESSAGE_LENGTH}
        rows={5}
        placeholder={PLACEHOLDER}
        aria-describedby={describedBy}
        aria-invalid={error !== null || undefined}
        className={cn(
          "mt-3 min-h-36 rounded-2xl border-input bg-card px-4 py-3.5 text-lg leading-relaxed md:text-lg",
          "placeholder:text-muted-foreground",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          error !== null && "border-destructive",
        )}
      />
      {showCount ? (
        <p id={countId} className="mt-2 text-right text-sm text-muted-foreground tabular-nums">
          {value.length} / {MAX_MESSAGE_LENGTH}
          <span className="sr-only"> characters</span>
        </p>
      ) : null}
      {error !== null ? (
        <p id={errorId} role="alert" className="mt-2 font-medium text-destructive">
          {error}
        </p>
      ) : null}
      {examples.length > 0 ? (
        <div className="mt-4">
          <p className="text-base text-muted-foreground" id={exampleId}>
            Or tap an example:
          </p>
          <ul className="mt-2 flex flex-col items-start gap-2">
            {examples.map((example) => (
              <li key={example}>
                <button
                  type="button"
                  aria-describedby={exampleId}
                  onClick={() => onChange(example)}
                  className={cn(
                    "inline-flex min-h-12 items-start gap-2 rounded-2xl border border-primary/25 bg-accent px-4 py-3 text-left text-base leading-snug font-medium text-accent-foreground hover:border-primary",
                    focusRingClass,
                  )}
                >
                  <MousePointerClick aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                  <span>
                    <span className="sr-only">Use the example: </span>
                    {example}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
