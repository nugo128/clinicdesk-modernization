import { expect, type Page } from '@playwright/test';
import type { Booking, ClinicUi, NewClient } from './clinic-ui';

// Page object for the Angular 22 UI. (While Appointments was still on the legacy screen, this class delegated
// those steps to LegacyUi at /legacy/; see the history of this file at tag m4~1.)
export class ModernUi implements ClinicUi {
  readonly name = 'modern' as const;
  constructor(private readonly page: Page) {}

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

  async gotoDay(date: string) {
    await this.page.goto(`/appointments?date=${date}`);
    await expect(this.page.getByLabel('Day', { exact: true })).toHaveValue(date);
    await expect(this.page.locator('.summary')).toHaveAttribute('data-day', date);
  }

  async book(b: Booking) {
    await this.page.getByRole('button', { name: 'New booking' }).click();
    const dialog = this.page.getByRole('dialog', { name: 'New booking' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Client').locator('option', { hasText: b.client })).toHaveCount(1);
    await dialog.getByLabel('Client').selectOption({ label: b.client });
    await dialog.getByLabel('Doctor').selectOption({ label: b.doctor });
    await dialog.getByLabel('Time').selectOption({ label: b.time });
    await dialog.getByLabel('Duration').selectOption({ label: `${b.duration} min` });
    await dialog.getByLabel(/^Reason/).fill(b.reason);
    await dialog.getByRole('button', { name: 'Book appointment' }).click();
  }

  bookingError() { return this.page.getByRole('dialog', { name: 'New booking' }).getByRole('alert'); }

  async closeBooking() {
    const dialog = this.page.getByRole('dialog', { name: 'New booking' });
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
  }

  appointment(time: string, client: string) {
    return this.page.locator(`[data-testid="appt"][data-start="${time}"]`).filter({ hasText: client });
  }

  status(time: string, client: string) { return this.appointment(time, client).locator('.pill'); }

  async cancel(time: string, client: string) {
    await this.appointment(time, client).getByRole('button', { name: /^Cancel appointment for/ }).click();
    await this.page.getByRole('dialog', { name: 'Cancel this appointment?' }).getByRole('button', { name: 'Cancel appointment' }).click();
  }
}
