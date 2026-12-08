/**
 * Synthetic appointment slots, generated relative to the customer's own clock and time
 * zone (the browser's local time). Nothing here is live availability and nothing is ever
 * booked. The same professional and the same moment always give the same slots, so every
 * screen (booking list, details, options, selector, confirmation) agrees, after a refresh
 * too, and Reset demo needs nothing to restore: the slots follow the current date.
 *
 * Rules:
 * - every slot starts at least LEAD_MINUTES from now (never in the past);
 * - every slot starts within WINDOW_HOURS (48 hours) of now;
 * - today's slots are shown while any are left, then tomorrow's and the next day's;
 * - each professional has their own daily times, so there are always several choices.
 */

/** A slot must start at least this long from now. */
export const LEAD_MINUTES = 30;
/** No slot starts later than this many hours from now. */
export const WINDOW_HOURS = 48;

/** Each professional's daily sample times (24-hour "HH:MM"). */
const DAILY_TIMES: Readonly<Record<string, readonly string[]>> = {
  priya: ["11:30", "15:00", "18:30"],
  rahul: ["10:00", "13:30", "17:00"],
  sunita: ["09:00", "12:30", "16:30"],
  anita: ["10:00", "14:00", "19:00"],
  meena: ["09:30", "13:00", "17:30"],
  kavya: ["12:00", "16:00", "20:00"],
  arjun: ["09:00", "12:00", "18:00"],
  dev: ["11:00", "15:30", "19:30"],
  leela: ["08:30", "11:00", "15:00"],
  ritu: ["10:30", "14:30", "17:30"],
};

/** Used for any professional without times of their own. */
const DEFAULT_TIMES = ["10:00", "14:00", "18:00"] as const;

/**
 * The time a "Book again" customer usually books (their last visit's time). Priya is
 * never free then, which is the sample's "unavailable at your selected time" scenario.
 */
export const USUAL_TIME = "10:00";

export interface Slot {
  /** Local date and time, "YYYY-MM-DDTHH:MM": stable, and safe in a URL. */
  key: string;
  start: Date;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function slotKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/** A local date key, "YYYY-MM-DD". */
export function dayKey(date: Date): string {
  return slotKey(date).slice(0, 10);
}

const SLOT_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u;

export function isSlotKey(value: unknown): value is string {
  return typeof value === "string" && SLOT_KEY_PATTERN.test(value);
}

/** The slots at the given daily times, within the window, earliest first. */
function slotsAt(times: readonly string[], now: Date): Slot[] {
  const earliest = now.getTime() + LEAD_MINUTES * 60_000;
  const latest = now.getTime() + WINDOW_HOURS * 3_600_000;
  const slots: Slot[] = [];
  for (let offset = 0; offset <= 2; offset += 1) {
    for (const time of times) {
      const [hours = 0, minutes = 0] = time.split(":").map(Number);
      const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + offset,
        hours,
        minutes,
      );
      const at = start.getTime();
      if (at >= earliest && at <= latest) slots.push({ key: slotKey(start), start });
    }
  }
  return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** A professional's sample slots in the next 48 hours, earliest first (never empty). */
export function slotsFor(professionalId: string, now: Date): Slot[] {
  return slotsAt(DAILY_TIMES[professionalId] ?? DEFAULT_TIMES, now);
}

/** The earliest sample slot, which the selector highlights. */
export function earliestSlot(professionalId: string, now: Date): Slot {
  const [first] = slotsFor(professionalId, now);
  if (first === undefined) throw new Error(`no sample slots for ${professionalId}`);
  return first;
}

/** The slot with this key, if the professional still offers it. */
export function findSlot(professionalId: string, key: string, now: Date): Slot | null {
  return slotsFor(professionalId, now).find((slot) => slot.key === key) ?? null;
}

/** The customer's usual time, at its next occurrence (the "selected time" in Book again). */
export function usualSlot(now: Date): Slot {
  const [first] = slotsAt([USUAL_TIME], now);
  if (first === undefined) throw new Error("no usual slot");
  return first;
}

/** Slots grouped by local date, in order. */
export function slotsByDay(slots: readonly Slot[]): { day: string; slots: Slot[] }[] {
  const groups: { day: string; slots: Slot[] }[] = [];
  for (const slot of slots) {
    const day = dayKey(slot.start);
    const last = groups.at(-1);
    if (last !== undefined && last.day === day) last.slots.push(slot);
    else groups.push({ day, slots: [slot] });
  }
  return groups;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function daysBetween(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** "Today", "Tomorrow" or the weekday, relative to now. */
export function relativeDay(date: Date, now: Date): string {
  const days = daysBetween(now, date);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return WEEKDAYS[date.getDay()] ?? "";
}

/** "8 December". */
export function dayMonth(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()] ?? ""}`;
}

/** "Tuesday 8 December". */
export function fullDate(date: Date): string {
  return `${WEEKDAYS[date.getDay()] ?? ""} ${dayMonth(date)}`;
}

/** "10:00 AM". */
export function timeOfDay(date: Date): string {
  const hours = date.getHours();
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${pad(date.getMinutes())} ${hours < 12 ? "AM" : "PM"}`;
}

/** "Today, 8 December · 6:30 PM". */
export function slotLabel(slot: Slot, now: Date): string {
  return `${relativeDay(slot.start, now)}, ${dayMonth(slot.start)} · ${timeOfDay(slot.start)}`;
}

/** The date some whole days before now, for synthetic past visits. */
export function daysAgo(days: number, now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 12, 0);
}

/** The browser's time zone name, e.g. "Asia/Kolkata", when the browser reports one. */
export function localTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}
