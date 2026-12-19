import { expect, type Page } from '@playwright/test';
import type { Booking, ClinicUi, NewClient } from './clinic-ui';

// Page object for the SAMPLE legacy AngularJS UI (hash routes, Bootstrap modal, window.confirm).
export class LegacyUi implements ClinicUi {
  readonly name = 'legacy' as const;
  constructor(private readonly page: Page, private readonly root: string) {}

  async gotoClients() {
    await this.page.goto(`${this.root}#!/clients`);
    await expect(this.page.getByRole('heading', { name: /^Clients/ })).toBeVisible();
    await expect(this.page.getByText('Loading...')).toBeHidden();
  }

  async searchClients(query: string) {
    await this.page.getByPlaceholder('Search by name or phone').fill(query);
    await this.page.getByRole('button', { name: 'Search' }).click();
    await expect(this.page.locator('#clientCount')).toHaveText(/found/);
  }

  clientNames() { return this.page.locator('table.table-clients tbody tr td:first-child a'); }

  async createClient(c: NewClient) {
    await this.page.goto(`${this.root}#!/clients/new`);
    await this.page.getByLabel('Full name').fill(c.fullName);
    await this.page.getByLabel('Phone').fill(c.phone);
    if (c.email) await this.page.getByLabel('Email').fill(c.email);
    await this.page.getByRole('button', { name: 'Save' }).click();
    await expect(this.page.locator('#globalAlert')).toHaveText('Client saved.');
  }

  async gotoDay(date: string) {
    await this.page.goto(`${this.root}#!/appointments?date=${date}`);
    await expect(this.page.getByLabel('Day')).toHaveValue(date);
  }

  async book(b: Booking) {
    await this.page.getByRole('button', { name: 'Book appointment' }).click();
    const modal = this.page.locator('#bookModal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('#bookClient option', { hasText: b.client })).toHaveCount(1);
    await modal.getByLabel('Client').selectOption({ label: b.client });
    await modal.getByLabel('Doctor').selectOption({ label: b.doctor });
    await modal.getByLabel('Time').selectOption({ label: b.time });
    await modal.getByLabel('Duration').selectOption({ label: `${b.duration} min` });
    await modal.getByLabel('Reason').fill(b.reason);
    await modal.getByRole('button', { name: 'Book', exact: true }).click();
  }

  bookingError() { return this.page.locator('#bookModal .alert-danger'); }

  async closeBooking() {
    await this.page.locator('#bookModal').getByRole('button', { name: 'Close' }).last().click();
    await expect(this.page.locator('#bookModal')).toBeHidden();
  }

  appointment(time: string, client: string) {
    return this.page.locator('table.table-appointments tbody tr').filter({ hasText: client }).filter({ hasText: `${time} -` });
  }

  status(time: string, client: string) { return this.appointment(time, client).locator('.status-cell'); }

  async cancel(time: string, client: string) {
    this.page.once('dialog', (d) => d.accept());
    await this.appointment(time, client).getByRole('button', { name: 'Cancel' }).click();
  }
}
