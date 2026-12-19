import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { ClinicApiV2 } from './clinic-api-v2';
import { ApiError } from './models';

describe('ClinicApiV2', () => {
  let api: ClinicApiV2;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [ClinicApiV2, provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ClinicApiV2);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('takes "today" from the clinic, not from the browser, and asks only once', async () => {
    const first = firstValueFrom(api.clinic());
    http.expectOne('/api/v2/clinic').flush({ timeZone: 'Asia/Tbilisi', today: '2031-03-10', now: '2031-03-10T02:30:00+04:00', doctors: ['Dr. A'] });
    expect(await first).toEqual({ today: '2031-03-10', now: '2031-03-10T02:30', doctors: ['Dr. A'], timeZone: 'Asia/Tbilisi' });
    expect((await firstValueFrom(api.clinic())).today).toBe('2031-03-10');
    http.expectNone('/api/v2/clinic');
  });

  it('keeps the clinic wall-clock time of an instant with offset', async () => {
    const result = firstValueFrom(api.day('2031-03-10'));
    http.expectOne((r) => r.url === '/api/v2/appointments' && r.params.get('date') === '2031-03-10').flush([
      { id: 1, clientId: 1, clientName: 'Amelia Hart', doctor: 'Dr. A', start: '2031-03-10T09:00:00+04:00', end: '2031-03-10T09:30:00+04:00', reason: '', status: 'booked' },
    ]);
    const [a] = await result;
    expect(a.start).toBe('2031-03-10T09:00');
    expect(a.end).toBe('2031-03-10T09:30');
  });

  it('maps a 409 ProblemDetails to an ApiError with the server detail', async () => {
    const result = firstValueFrom(api.book({ clientId: 1, doctor: 'Dr. A', date: '2031-03-10', time: '10:15', durationMinutes: 30, reason: '' })).catch((e: ApiError) => e);
    const req = http.expectOne('/api/v2/appointments');
    expect(req.request.body.start).toBe('2031-03-10T10:15');
    req.flush({ title: 'Time slot already booked', status: 409, detail: 'Dr. A already has an appointment from 10:00 to 10:30.' }, { status: 409, statusText: 'Conflict' });
    const e = (await result) as ApiError;
    expect(e.title).toBe('Time slot already booked');
    expect(e.detail).toContain('10:00 to 10:30');
  });
});
