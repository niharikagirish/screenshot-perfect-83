import { quoteInContext } from "@/lib/quote-context";

/**
 * The customer's sentence with the exact supporting quote highlighted. The highlight is
 * marked by weight, underline and a "Your words" label as well as colour.
 */
export function QuoteInContext({ message, quote }: { message: string; quote: string }) {
  const context = quoteInContext(message, quote);
  return (
    <figure className="rounded-xl bg-secondary px-3.5 py-3 text-base leading-relaxed">
      <figcaption className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Your words
      </figcaption>
      <blockquote className="mt-1 text-foreground">
        {context === null ? (
          <q>{quote}</q>
        ) : (
          <>
            {context.before.length > 0 ? <span>{context.before}</span> : null}
            <mark className="rounded bg-accent px-0.5 font-semibold text-accent-foreground underline decoration-primary decoration-2 underline-offset-4">
              {context.quote}
            </mark>
            {context.after.length > 0 ? <span>{context.after}</span> : null}
          </>
        )}
      </blockquote>
    </figure>
  );
}
