import { expect, type Page } from '@playwright/test';
import type { Booking, ClinicUi, NewClient } from './clinic-ui';
import { LegacyUi } from './legacy-ui';

// Page object for the Angular 22 UI. During the strangler period, screens that have not moved yet are reached
// through the legacy UI at /legacy/, exactly as a user would via the "legacy" nav link.
export class ModernUi implements ClinicUi {
  readonly name = 'modern' as const;
  private readonly legacy: LegacyUi;
  constructor(private readonly page: Page) {
    this.legacy = new LegacyUi(page, '/legacy/');
  }

  async gotoClients() {
    await this.page.goto('/clients');
    await expect(this.page.getByRole('heading', { name: 'Clients', exact: true })).toBeVisible();
    await expect(this.page.locator('.client-list')).toHaveAttribute('aria-busy', 'false');
  }

  async searchClients(query: string) {
    await this.page.getByLabel('Search clients').fill(query);
    await expect(this.page.locator('.client-list')).toHaveAttribute('data-query', query.trim());
  }

  clientNames() { return this.page.locator('.client-list .client-name'); }

  async createClient(c: NewClient) {
    await this.page.goto('/clients/new');
    await this.page.getByLabel('Full name').fill(c.fullName);
    await this.page.getByLabel('Phone').fill(c.phone);
    if (c.email) await this.page.getByLabel(/^Email/).fill(c.email);
    await this.page.getByRole('button', { name: 'Save client' }).click();
    await expect(this.page.getByRole('status')).toHaveText('Client saved.');
  }

  // Not migrated yet: Appointments still runs on the legacy screen.
  gotoDay(date: string) { return this.legacy.gotoDay(date); }
  book(b: Booking) { return this.legacy.book(b); }
  bookingError() { return this.legacy.bookingError(); }
  closeBooking() { return this.legacy.closeBooking(); }
  appointment(time: string, client: string) { return this.legacy.appointment(time, client); }
  status(time: string, client: string) { return this.legacy.status(time, client); }
  cancel(time: string, client: string) { return this.legacy.cancel(time, client); }
}
