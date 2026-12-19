import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { ClinicApiV1 } from './clinic-api-v1';

describe('ClinicApiV1 (legacy-compatible adapter)', () => {
  let api: ClinicApiV1;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [ClinicApiV1, provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ClinicApiV1);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('maps PascalCase clients and trims the legacy date format', async () => {
    const result = firstValueFrom(api.searchClients('hart'));
    const req = http.expectOne((r) => r.url === '/api/clients' && r.params.get('search') === 'hart');
    req.flush([{ Id: 1, FullName: 'Amelia Hart', Phone: '555-0101', Email: null, DateOfBirth: '1986-04-12T00:00:00', CreatedAt: '2024-03-01T09:00:00' }]);
    expect(await result).toEqual([{ id: 1, fullName: 'Amelia Hart', phone: '555-0101', email: null, dateOfBirth: '1986-04-12' }]);
  });

  it('sends bookings as clinic wall-clock time without offset', async () => {
    const result = firstValueFrom(api.book({ clientId: 2, doctor: 'Dr. Mei Tanaka', date: '2031-03-10', time: '10:30', durationMinutes: 30, reason: 'x' }));
    const req = http.expectOne('/api/appointments');
    expect(req.request.body).toEqual({ ClientId: 2, Doctor: 'Dr. Mei Tanaka', Start: '2031-03-10T10:30:00', DurationMinutes: 30, Reason: 'x' });
    req.flush({ Id: 9, ClientId: 2, ClientName: 'Daniel Okoro', Doctor: 'Dr. Mei Tanaka', Start: '2031-03-10T10:30:00', End: '2031-03-10T11:00:00', Reason: 'x', Status: 'Booked', CreatedAt: '2031-01-01T00:00:00' }, { status: 201, statusText: 'Created' });
    expect((await result).start).toBe('2031-03-10T10:30');
    expect((await result).status).toBe('booked');
  });

  it('turns a 409 into an ApiError with the legacy message', async () => {
    const result = firstValueFrom(api.cancel(1)).catch((e) => e);
    http.expectOne('/api/appointments/1/cancel').flush({ Message: 'nope' }, { status: 409, statusText: 'Conflict' });
    expect((await result).detail).toBe('nope');
  });
});
