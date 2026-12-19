import type { Locator } from '@playwright/test';

// One interface, one page object per UI, so the same scenarios run on the legacy and the modern front end.
export interface NewClient { fullName: string; phone: string; email?: string }
export interface Booking { client: string; doctor: string; time: string; duration: 15 | 30 | 45 | 60; reason: string }

export interface ClinicUi {
  readonly name: 'legacy' | 'modern';
  gotoClients(): Promise<void>;
  searchClients(query: string): Promise<void>;
  clientNames(): Locator;
  createClient(client: NewClient): Promise<void>;
  gotoDay(date: string): Promise<void>;
  book(booking: Booking): Promise<void>;
  bookingError(): Locator;
  closeBooking(): Promise<void>;
  appointment(time: string, client: string): Locator;
  status(time: string, client: string): Locator;
  cancel(time: string, client: string): Promise<void>;
}
