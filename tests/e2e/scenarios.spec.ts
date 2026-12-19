import { test, expect } from './fixtures';

// UI characterization: written once, run against every UI through its page object.
test.describe.configure({ mode: 'serial' });

test('search client', async ({ ui }) => {
  await ui.gotoClients();
  await ui.searchClients('grace');
  await expect(ui.clientNames()).toHaveText(['Grace Kim']);
});

test('create client', async ({ ui }) => {
  const name = `Test Client ${Date.now().toString(36)}`;
  await ui.createClient({ fullName: name, phone: '555-0150', email: 'test.client@example.com' });
  await ui.gotoClients();
  await ui.searchClients(name);
  await expect(ui.clientNames()).toHaveText([name]);
});

test.describe('booking day', () => {
  test.beforeAll(async ({ request, baseURL, day }) => {
    // Start from an empty day (v1 API exists on every back end in this repo).
    const res = await request.get(`${baseURL}api/appointments?date=${day}`);
    for (const a of await res.json()) {
      if (a.Status === 'Booked') await request.post(`${baseURL}api/appointments/${a.Id}/cancel`);
    }
  });

  test('book slot', async ({ ui, day }) => {
    await ui.gotoDay(day);
    await ui.book({ client: 'Amelia Hart', doctor: 'Dr. Amara Reyes', time: '10:00', duration: 30, reason: 'Annual check-up' });
    await expect(ui.appointment('10:00', 'Amelia Hart')).toBeVisible();
    await expect(ui.status('10:00', 'Amelia Hart')).toContainText('Booked');
  });

  test.describe(() => {
    test.use({ allowHttpErrors: [409] });
    test('double-book rejected', async ({ ui, day }) => {
      await ui.gotoDay(day);
      await ui.book({ client: 'Daniel Okoro', doctor: 'Dr. Amara Reyes', time: '10:15', duration: 30, reason: 'Vaccination' });
      await expect(ui.bookingError()).toContainText(/already booked/i);
      await ui.closeBooking();
      await expect(ui.appointment('10:15', 'Daniel Okoro')).toHaveCount(0);
    });
  });

  test('cancel', async ({ ui, day }) => {
    await ui.gotoDay(day);
    await ui.cancel('10:00', 'Amelia Hart');
    await expect(ui.status('10:00', 'Amelia Hart')).toContainText('Cancelled');
  });
});
