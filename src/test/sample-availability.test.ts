import { describe, expect, it } from "vitest";

import {
  earliestSlot,
  findSlot,
  slotLabel,
  slotsByDay,
  slotsFor,
  usualSlot,
  WINDOW_HOURS,
} from "@/lib/sample-availability";

const PROFESSIONALS = ["priya", "rahul", "sunita", "anita", "meena", "leela"];
const HOUR = 3_600_000;

describe("sample availability relative to the customer's clock", () => {
  // Every half hour across two days, including late evening and just after midnight.
  const moments = Array.from(
    { length: 96 },
    (_, index) => new Date(2026, 11, 9, 0, 15 + index * 30),
  );

  it.each(PROFESSIONALS)(
    "gives %s only future slots, all within 48 hours, earliest first",
    (id) => {
      for (const now of moments) {
        const slots = slotsFor(id, now);
        expect(slots.length).toBeGreaterThanOrEqual(3);
        for (const slot of slots) {
          expect(slot.start.getTime()).toBeGreaterThan(now.getTime());
          expect(slot.start.getTime() - now.getTime()).toBeLessThanOrEqual(WINDOW_HOURS * HOUR);
        }
        const times = slots.map((slot) => slot.start.getTime());
        expect([...times].sort((a, b) => a - b)).toEqual(times);
        expect(earliestSlot(id, now).key).toBe(slots[0]?.key);
      }
    },
  );

  it("shows today's slots while some are left, otherwise tomorrow and the day after", () => {
    const morning = new Date(2026, 11, 9, 8, 0);
    expect(slotsByDay(slotsFor("priya", morning)).map((group) => group.day)).toEqual([
      "2026-12-09",
      "2026-12-10",
    ]);
    const evening = new Date(2026, 11, 9, 19, 0);
    expect(slotsByDay(slotsFor("priya", evening)).map((group) => group.day)).toEqual([
      "2026-12-10",
      "2026-12-11",
    ]);
  });

  it("is the same on every call for the same moment, and differs between professionals", () => {
    const now = new Date(2026, 11, 9, 8, 0);
    expect(slotsFor("priya", now)).toEqual(slotsFor("priya", new Date(now)));
    expect(earliestSlot("priya", now).key).not.toBe(earliestSlot("rahul", now).key);
    expect(earliestSlot("rahul", now).key).not.toBe(earliestSlot("sunita", now).key);
  });

  it("labels slots relative to today, and finds only real, future slots", () => {
    const now = new Date(2026, 11, 9, 8, 0);
    expect(slotLabel(earliestSlot("priya", now), now)).toBe("Today, 9 December · 11:30 AM");
    expect(slotLabel(usualSlot(now), now)).toBe("Today, 9 December · 10:00 AM");
    expect(findSlot("priya", "2026-12-10T15:00", now)?.key).toBe("2026-12-10T15:00");
    expect(findSlot("priya", "2026-12-09T07:00", now)).toBeNull(); // passed
    expect(findSlot("priya", "2026-12-09T10:00", now)).toBeNull(); // not one of hers
  });

  it("never offers Priya the customer's usual time (the unavailable scenario)", () => {
    for (const now of moments) {
      expect(findSlot("priya", usualSlot(now).key, now)).toBeNull();
    }
  });
});
