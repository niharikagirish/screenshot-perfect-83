/**
 * Synthetic appointment slots, generated relative to the current moment and shown in the
 * customer's market time zone, Asia/Kolkata (India Standard Time, UTC+5:30, no daylight
 * saving). Every date and time the prototype shows is Kolkata time, whatever the browser's
 * own time zone, so every screen agrees. Nothing here is live availability and nothing is
 * ever booked. The same professional and the same moment always give the same slots, so
 * every screen (service, professional, options, selector, confirmation) agrees, after a
 * refresh too, and Reset demo needs nothing to restore: the slots follow the current date.
 *
 * Rules:
 * - every slot starts at least LEAD_MINUTES from now (never in the past);
 * - every slot starts within WINDOW_HOURS (48 hours) of now;
 * - today's slots are shown while any are left, then tomorrow's and the next day's;
 * - each professional has their own daily times, so there are always several choices.
 */

/** The time zone every date and time is shown in. */
export const TIME_ZONE = "Asia/Kolkata";
/** Asia/Kolkata's fixed offset from UTC (it has no daylight saving). */
const OFFSET_MS = (5 * 60 + 30) * 60_000;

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
  arjun: ["09:00", "12:00", "18:00"],
  dev: ["11:00", "15:30", "19:30"],
  leela: ["08:30", "11:00", "15:00"],
  ritu: ["10:30", "14:30", "17:30"],
};

/** Used for any professional without times of their own. */
const DEFAULT_TIMES = ["10:00", "14:00", "18:00"] as const;

export interface Slot {
  /** Kolkata date and time, "YYYY-MM-DDTHH:MM": stable, and safe in a URL. */
  key: string;
  start: Date;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Kolkata wall-clock parts of a moment. */
function parts(date: Date): {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hours: number;
  minutes: number;
} {
  const wall = new Date(date.getTime() + OFFSET_MS);
  return {
    year: wall.getUTCFullYear(),
    month: wall.getUTCMonth(),
    day: wall.getUTCDate(),
    weekday: wall.getUTCDay(),
    hours: wall.getUTCHours(),
    minutes: wall.getUTCMinutes(),
  };
}

/** The moment of a Kolkata wall-clock date and time (day may overflow the month). */
function kolkata(year: number, month: number, day: number, hours: number, minutes: number): Date {
  return new Date(Date.UTC(year, month, day, hours, minutes) - OFFSET_MS);
}

export function slotKey(date: Date): string {
  const { year, month, day, hours, minutes } = parts(date);
  return `${year}-${pad(month + 1)}-${pad(day)}T${pad(hours)}:${pad(minutes)}`;
}

/** A Kolkata date key, "YYYY-MM-DD". */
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
  const today = parts(now);
  const slots: Slot[] = [];
  for (let offset = 0; offset <= 2; offset += 1) {
    for (const time of times) {
      const [hours = 0, minutes = 0] = time.split(":").map(Number);
      const start = kolkata(today.year, today.month, today.day + offset, hours, minutes);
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

/** Slots grouped by Kolkata date, in order. */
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
  const a = parts(from);
  const b = parts(to);
  return Math.round(
    (Date.UTC(b.year, b.month, b.day) - Date.UTC(a.year, a.month, a.day)) / 86_400_000,
  );
}

/** "Today", "Tomorrow" or the weekday, relative to now. */
export function relativeDay(date: Date, now: Date): string {
  const days = daysBetween(now, date);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return WEEKDAYS[parts(date).weekday] ?? "";
}

/** "8 December". */
export function dayMonth(date: Date): string {
  const { day, month } = parts(date);
  return `${day} ${MONTHS[month] ?? ""}`;
}

/** "8 Dec": the short form, for a button. */
export function shortDayMonth(date: Date): string {
  const { day, month } = parts(date);
  return `${day} ${(MONTHS[month] ?? "").slice(0, 3)}`;
}

/** "10:00 AM". */
export function timeOfDay(date: Date): string {
  const { hours, minutes } = parts(date);
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${pad(minutes)} ${hours < 12 ? "AM" : "PM"}`;
}

/** "Today, 8 December · 6:30 PM". */
export function slotLabel(slot: Slot, now: Date): string {
  return `${relativeDay(slot.start, now)}, ${dayMonth(slot.start)} · ${timeOfDay(slot.start)}`;
}

/** Noon (Kolkata) some whole days before now, for synthetic past visits. */
export function daysAgo(days: number, now: Date): Date {
  const today = parts(now);
  return kolkata(today.year, today.month, today.day - days, 12, 0);
}
