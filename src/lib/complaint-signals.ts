/**
 * Conservative, local complaint-signal check (English, Hindi and romanised Hindi).
 *
 * This is an additional safety layer only. It runs before any preference extraction
 * so that clear complaints never reach the card flow, but a keyword list cannot detect
 * every complaint: AI complaint detection and the rating rule still apply afterwards.
 * Patterns favour precision; simple negations ("not rude", "कुछ नहीं टूटा") are ignored.
 */

type NegationCheck = "none" | "before" | "before_and_after";

interface SignalPattern {
  id: string;
  pattern: RegExp;
  negation: NegationCheck;
}

export interface ComplaintSignalMatch {
  id: string;
  /** The exact text that matched, taken from the customer's words. */
  text: string;
}

export interface ComplaintSignalResult {
  detected: boolean;
  matches: ComplaintSignalMatch[];
}

// Damage is matched only as an event done to something ("broke my vase", "cracked a tile",
// "got scratched"), never as a condition the customer wants handled ("damaged hair",
// "stained tiles", "broken nails", "burnt pans").
const DAMAGE_VERBS =
  "broke|cracked|scratched|damaged|stained|burnt|burned|ruined|chipped|dented|tore|ripped|spoiled";
const DAMAGE_OBJECTS = "my|the|our|a|an|his|her|their|some|it|them|everything|something";
const DAMAGE_RESULTS =
  "broken|cracked|scratched|damaged|stained|burnt|ruined|chipped|dented|torn|spoiled";

const SIGNAL_PATTERNS: readonly SignalPattern[] = [
  // English: conduct and safety.
  {
    id: "en_conduct",
    pattern:
      /\b(rude|rudely|misbehav\w*|abusive|harass\w*|threaten\w*|(shouted|yelled|screamed|swore) at)\b/giu,
    negation: "before",
  },
  {
    id: "en_unsafe",
    pattern: /\b((felt|feel|was|were) unsafe|unsafe (behaviou?r|conduct))\b/giu,
    negation: "before",
  },
  // English: damage caused during the visit.
  {
    id: "en_damage",
    pattern: new RegExp(
      `\\b((${DAMAGE_VERBS}) (${DAMAGE_OBJECTS})|(got|was|were|been) (${DAMAGE_RESULTS})|left (a |the )?(mess|stain|stains|scratch|scratches|marks?))\\b`,
      "giu",
    ),
    negation: "before",
  },
  { id: "en_theft", pattern: /\b(stole|stolen|theft)\b/giu, negation: "before" },
  { id: "en_injury", pattern: /\b(hurt me|injured|injury)\b/giu, negation: "before" },
  // English: missed or late visit. "Never arrived" is itself the complaint, so no negation check.
  {
    id: "en_no_show",
    pattern:
      /\b(never (arrived|came|showed up|turned up)|did ?n[o']?t (arrive|show up|turn up|come)|no[- ]show|missed (the|my) appointment)\b/giu,
    negation: "none",
  },
  {
    id: "en_late",
    // "came 20 minutes late", "was very late", "was 30 mins late"; not "was a late appointment".
    pattern:
      /\b((came|arrived|turned up) (\w+ ){0,3}late|(was|were) ((very|really|so|quite) |\d+ (min|mins|minutes|hour|hours|hr|hrs) )?late)\b(?! (appointment|slot|booking|morning|evening|afternoon|night))/giu,
    negation: "before",
  },
  {
    id: "en_complaint",
    pattern: /\b(overcharged|refund|complain(t|ts|ed|ing)?)\b/giu,
    negation: "before",
  },
  // Hindi (Devanagari). Word boundaries do not apply to Devanagari in JavaScript, so damage
  // is matched as a completed action ("टूट गई", "तोड़ दिया"), not as the adjective "टूटे".
  {
    id: "hi_damage",
    pattern:
      /(टूट (गई|गया|गए|गयी)|(तोड़|तोड) (दिया|दी|दिए|डाला|डाली)|(खराब|ख़राब) कर (दिया|दी|दिए)|(नुकसान|नुक़सान) (किया|कर दिया|हुआ|पहुँचाया|पहुंचाया))/gu,
    negation: "before_and_after",
  },
  { id: "hi_conduct", pattern: /(बदतमीज़|बदतमीज)/gu, negation: "before_and_after" },
  { id: "hi_theft", pattern: /(चोरी)/gu, negation: "before_and_after" },
  { id: "hi_no_show", pattern: /((आया|आई|आए) ही नहीं)/gu, negation: "none" },
  { id: "hi_late", pattern: /(देर से (आया|आई|आए))/gu, negation: "before_and_after" },
  { id: "hi_complaint", pattern: /(शिकायत)/gu, negation: "before_and_after" },
  // Romanised Hindi.
  {
    id: "hinglish_damage",
    pattern:
      /\b((toot|tut|toota|tooti|tuta|tuti) (gaya|gayi|gai|gya)|tod (diya|di|dia)|kharab kar (diya|di|dia)|nuksa+n (kiya|kar diya|hua|ho gaya))\b/giu,
    negation: "before_and_after",
  },
  { id: "hinglish_conduct", pattern: /\b(badtameez\w*)\b/giu, negation: "before_and_after" },
  { id: "hinglish_theft", pattern: /\b(chori)\b/giu, negation: "before_and_after" },
  {
    id: "hinglish_no_show",
    pattern: /\b((aaya|aayi|aaye|aya|ayi) hi (nahi|nahin|nhi))\b/giu,
    negation: "none",
  },
  {
    id: "hinglish_late",
    pattern: /\b((late|der se) (aaya|aayi|aaye|aya|ayi))\b/giu,
    negation: "before_and_after",
  },
  { id: "hinglish_complaint", pattern: /\b(shikayat)\b/giu, negation: "before_and_after" },
];

// "na" is deliberately excluded: in romanised Hindi it is usually a tag ("tha na"), not a negator.
const NEGATORS_BEFORE =
  /^(not|no|never|without|nothing|none|neither|nor|cannot|\p{L}+n't|नहीं|न|मत|nahi|nahin|nhi)$/iu;
const NEGATORS_AFTER = /^(नहीं|न|nahi|nahin|nhi)$/iu;

// Negation does not reach across punctuation or a contrastive conjunction.
const CLAUSE_BOUNDARY =
  /[.,;:!?।|()\n]|\s[–—-]\s|\b(?:but|however|although|though|whereas|lekin|magar|balki)\b|(?:लेकिन|मगर|बल्कि|किंतु|परंतु)/giu;

function tokens(text: string): string[] {
  return text
    .replace(/’/gu, "'")
    .split(/\s+/u)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

function clauseBefore(message: string, index: number): string {
  const head = message.slice(0, index);
  let start = 0;
  for (const match of head.matchAll(CLAUSE_BOUNDARY)) start = match.index + match[0].length;
  return head.slice(start);
}

function clauseAfter(message: string, index: number): string {
  const tail = message.slice(index);
  const boundary = new RegExp(CLAUSE_BOUNDARY.source, CLAUSE_BOUNDARY.flags).exec(tail);
  return boundary === null ? tail : tail.slice(0, boundary.index);
}

function isNegated(message: string, start: number, end: number, check: NegationCheck): boolean {
  if (check === "none") return false;
  const before = tokens(clauseBefore(message, start)).slice(-3);
  const negatedBefore = before.some(
    (token, index) =>
      NEGATORS_BEFORE.test(token) &&
      // "not only" and "not just" add emphasis; they do not negate.
      !(/^not$/iu.test(token) && /^(only|just)$/iu.test(before[index + 1] ?? "")),
  );
  if (negatedBefore) return true;
  if (check === "before_and_after") {
    const after = tokens(clauseAfter(message, end)).slice(0, 2);
    if (after.some((token) => NEGATORS_AFTER.test(token))) return true;
  }
  return false;
}

export function detectComplaintSignals(message: string): ComplaintSignalResult {
  const matches: ComplaintSignalMatch[] = [];

  for (const { id, pattern, negation } of SIGNAL_PATTERNS) {
    for (const match of message.matchAll(pattern)) {
      const start = match.index;
      const end = start + match[0].length;
      if (!isNegated(message, start, end, negation)) {
        matches.push({ id, text: match[0] });
      }
    }
  }

  return { detected: matches.length > 0, matches };
}
