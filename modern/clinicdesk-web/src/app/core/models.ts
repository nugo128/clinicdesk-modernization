/** Domain models used by every screen. Times are clinic wall-clock strings ("2031-03-10T10:00"), never Date objects,
 *  so the browser's own time zone can never shift them (legacy problem #4). */
export interface Client {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
  dateOfBirth: string | null; // yyyy-MM-dd
}

export interface ClientInput {
  fullName: string;
  phone: string;
  email: string | null;
  dateOfBirth: string | null;
}

export type AppointmentStatus = 'booked' | 'cancelled';

export interface Appointment {
  id: number;
  clientId: number;
  clientName: string;
  doctor: string;
  start: string; // yyyy-MM-ddTHH:mm (clinic time)
  end: string;
  reason: string;
  status: AppointmentStatus;
}

export interface BookingInput {
  clientId: number;
  doctor: string;
  date: string; // yyyy-MM-dd
  time: string; // HH:mm
  durationMinutes: number;
  reason: string;
}

export interface ClinicInfo {
  today: string; // yyyy-MM-dd at the clinic
  now: string; // yyyy-MM-ddTHH:mm at the clinic
  doctors: string[];
  timeZone: string | null;
}

/** A failed API call, whatever shape the server used (v1 {"Message"} or v2 ProblemDetails). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly title: string,
    readonly detail: string | null,
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(detail ?? title);
  }
}
