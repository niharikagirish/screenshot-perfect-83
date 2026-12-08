/**
 * The sentence around a quote, so the customer sees their exact words in context rather
 * than a fragment that could read differently on its own (for example a quote followed
 * by "is not for me"). The quote is located exactly; nothing is paraphrased.
 */
export interface QuoteInContext {
  before: string;
  quote: string;
  after: string;
}

// Sentence ends: Latin punctuation, the Devanagari danda and line breaks.
const SENTENCE_END = /[.!?।\n]/u;

/**
 * Returns the sentence containing the first exact occurrence of `quote`, split around
 * it, or null when the quote does not appear in the message.
 */
export function quoteInContext(message: string, quote: string): QuoteInContext | null {
  if (quote.length === 0) return null;
  const start = message.indexOf(quote);
  if (start === -1) return null;
  const end = start + quote.length;

  let sentenceStart = 0;
  for (let index = start - 1; index >= 0; index -= 1) {
    if (SENTENCE_END.test(message.charAt(index))) {
      sentenceStart = index + 1;
      break;
    }
  }

  let sentenceEnd = message.length;
  for (let index = end; index < message.length; index += 1) {
    if (SENTENCE_END.test(message.charAt(index))) {
      sentenceEnd = index + 1;
      break;
    }
  }

  return {
    before: message.slice(sentenceStart, start).trimStart(),
    quote,
    after: message.slice(end, sentenceEnd).trimEnd(),
  };
}
