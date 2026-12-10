import { describe, expect, it } from "vitest";

import { EVALUATION_CASES } from "@/data/sample";
import { detectComplaintSignals } from "@/lib/complaint-signals";

describe("local complaint signals", () => {
  const complaintCases = EVALUATION_CASES.filter((testCase) => testCase.expectedComplaint);
  const otherCases = EVALUATION_CASES.filter((testCase) => !testCase.expectedComplaint);

  it.each(complaintCases.map((testCase) => [testCase.id, testCase.message]))(
    "flags evaluation complaint case %s",
    (_id, message) => {
      expect(detectComplaintSignals(message).detected).toBe(true);
    },
  );

  it.each(otherCases.map((testCase) => [testCase.id, testCase.message]))(
    "does not flag non-complaint evaluation case %s",
    (_id, message) => {
      expect(detectComplaintSignals(message)).toEqual({ detected: false, matches: [] });
    },
  );

  it.each([
    "She came 20 minutes late.",
    "The professional never showed up.",
    "He was rude to my mother.",
    "The cleaner scratched the table.",
    "Mirror toot gaya.",
    "Vo aaya hi nahi.",
    "वह बहुत देर से आया।",
    "उसने गिलास तोड़ दिया।",
  ])("flags a clear complaint: %s", (message) => {
    expect(detectComplaintSignals(message).detected).toBe(true);
  });

  it.each([
    "Nothing was broken and she was not rude at all.",
    "No damage at all, very careful work.",
    "She wasn't late.",
    "I have no complaints.",
    "It was a late appointment but it went well.",
    "Please use products with no strong smell.",
    "कुछ भी नहीं टूटा, बहुत अच्छा काम।",
    "Koi nuksaan nahi hua.",
  ])("does not flag negated or harmless context: %s", (message) => {
    expect(detectComplaintSignals(message).detected).toBe(false);
  });

  it("reports the exact words that matched", () => {
    const message = "The cleaner cracked a tile and was rude.";
    const { matches } = detectComplaintSignals(message);

    expect(matches.map((match) => match.text).sort()).toEqual(["cracked a", "rude"]);
    for (const match of matches) expect(message).toContain(match.text);
  });

  it.each([
    "I have damaged hair, please use gentle heat.",
    "Please focus on the stained tiles near the sink.",
    "टूटे बालों का ध्यान रखें।",
    "Avoid products that are unsafe for kids.",
    "My nails are broken, keep them short.",
    "Please scrub the burnt pan bottoms.",
    "Please replace nothing; the tiles are cracked already.",
  ])("does not flag a condition the customer wants handled: %s", (message) => {
    expect(detectComplaintSignals(message).detected).toBe(false);
  });

  it.each([
    "No, she was rude.",
    "She didn't apologise, was rude.",
    "Never again, he broke my vase.",
    "Wo badtameez tha na.",
    "Not only rude but also careless.",
    "He shouted at me.",
    "She was 30 mins late.",
    "The tile got cracked.",
    "The cleaner left a mess.",
    "I felt unsafe during the visit.",
  ])("flags a complaint even with negation in another clause: %s", (message) => {
    expect(detectComplaintSignals(message).detected).toBe(true);
  });

  it.each([
    ["She did not break anything and was not rude.", false],
    ["Nothing got broken.", false],
    ["Use no harsh chemicals, but she was rude.", true],
    ["Koi nuksaan nahi hua.", false],
    ["Usne kuch nuksaan nahi kiya.", false],
  ])("scopes negation to its own clause: %s → %s", (message, expected) => {
    expect(detectComplaintSignals(message).detected).toBe(expected);
  });

  it.each([
    "Honestly the whole visit was terrible.",
    "Kaam bilkul bekaar tha.",
    "बाथरूम गंदा छोड़ दिया।",
  ])("is not a complete complaint detector: %s relies on AI detection", (message) => {
    expect(detectComplaintSignals(message).detected).toBe(false);
  });
});
