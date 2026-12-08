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

/** Whether the booking's professional isn't available right now (the sample's Priya). */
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
