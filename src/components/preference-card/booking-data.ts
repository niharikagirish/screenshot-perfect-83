import { slotsFor, type Slot } from "@/lib/sample-availability";
import {
  PAST_BOOKINGS,
  SAMPLE_PROFESSIONALS,
  type PastBooking,
  type PreferredProfessional,
  type SampleProfessional,
} from "@/data/sample";

export type Booking = (typeof PAST_BOOKINGS)[number];

export function findBooking(bookingId: string | null): Booking | null {
  return PAST_BOOKINGS.find((booking) => booking.id === bookingId) ?? null;
}

export function professionalById(id: string | null): SampleProfessional | null {
  return SAMPLE_PROFESSIONALS.find((professional) => professional.id === id) ?? null;
}

export function professionalFor(booking: Booking): SampleProfessional | null {
  return professionalById(booking.professionalId);
}

/** The professional a card could optionally be linked to: offered, never assumed. */
export function linkableProfessionalFor(booking: Booking | null): PreferredProfessional | null {
  if (booking === null) return null;
  const professional = professionalFor(booking);
  return professional === null ? null : { id: professional.id, name: professional.name };
}

/** Whether the booking's professional isn't available right now (the sample's Priya and Rahul). */
export function isUnavailable(booking: Booking): boolean {
  return (booking as PastBooking).unavailable === true;
}

/** The past booking with this professional, if any. */
export function bookingForProfessional(professionalId: string | null): Booking | null {
  return PAST_BOOKINGS.find((booking) => booking.professionalId === professionalId) ?? null;
}

/** The service a professional offers, as a customer reads it. */
export function serviceFor(professional: SampleProfessional): string {
  const booking = PAST_BOOKINGS.find((item) => item.professionalId === professional.id);
  return booking?.service ?? professional.category;
}

/**
 * "Best available": a service-led choice with no named professional. Its times are the
 * earliest across the service's other professionals (never the previous one), so the
 * customer books the service, not a person. Used as the selector's `who`.
 */
export const BEST_AVAILABLE = "best";

/** Best available's times for a booking's service, earliest first, one per time. */
export function bestAvailableSlots(booking: Booking, now: Date): Slot[] {
  const seen = new Map<string, Slot>();
  for (const professional of SAMPLE_PROFESSIONALS) {
    if (professional.category !== booking.category) continue;
    if (professional.id === booking.professionalId) continue;
    for (const slot of slotsFor(professional.id, now)) {
      if (!seen.has(slot.key)) seen.set(slot.key, slot);
    }
  }
  return [...seen.values()].sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** The times the selector offers for `who`: a professional, or Best available for a booking. */
export function slotsForWho(who: string, booking: Booking | null, now: Date): Slot[] {
  if (who === BEST_AVAILABLE) return booking === null ? [] : bestAvailableSlots(booking, now);
  return slotsFor(who, now);
}
