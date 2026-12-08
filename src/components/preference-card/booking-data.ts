import type { Availability } from "@/lib/app-navigation";
import {
  PAST_BOOKINGS,
  SAMPLE_PROFESSIONALS,
  type PreferredProfessional,
  type SampleProfessional,
} from "@/data/sample";

export type Booking = (typeof PAST_BOOKINGS)[number];

export function findBooking(bookingId: string | null): Booking | null {
  return PAST_BOOKINGS.find((booking) => booking.id === bookingId) ?? null;
}

export function professionalFor(booking: Booking): SampleProfessional | null {
  return (
    SAMPLE_PROFESSIONALS.find((professional) => professional.id === booking.professionalId) ?? null
  );
}

/** The professional a card could optionally be linked to: offered, never assumed. */
export function linkableProfessionalFor(booking: Booking | null): PreferredProfessional | null {
  if (booking === null) return null;
  const professional = professionalFor(booking);
  return professional === null ? null : { id: professional.id, name: professional.name };
}

/** Whether a developer can preview this professional as available (they have a Saturday slot). */
function canOverrideAvailability(professional: SampleProfessional): boolean {
  return professional.saturdaySlot !== undefined;
}

/**
 * The professional's synthetic availability this Saturday. `override` is the
 * developer-only `avail` URL parameter (null, as for customers, keeps the sample data).
 * `slot` is their Saturday slot when available, or their next free slot when not.
 * Sample data only: nothing is live or booked.
 */
export function availabilityOf(
  professional: SampleProfessional,
  override: Availability | null = null,
): { status: Availability; slot: string } {
  const status = canOverrideAvailability(professional)
    ? (override ?? professional.availabilityStatus)
    : professional.availabilityStatus;
  const slot =
    status === "available"
      ? (professional.saturdaySlot ?? professional.availability)
      : professional.availability;
  return { status, slot };
}
