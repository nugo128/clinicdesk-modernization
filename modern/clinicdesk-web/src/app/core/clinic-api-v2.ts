import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';
import { mapErrors } from './api-errors';
import { ClinicApi } from './clinic-api';
import { Appointment, BookingInput, Client, ClientInput, ClinicInfo } from './models';

interface ClientV2 { id: number; fullName: string; phone: string; email: string | null; dateOfBirth: string | null; createdAt: string }
interface AppointmentV2 { id: number; clientId: number; clientName: string; doctor: string; start: string; end: string; reason: string; status: 'booked' | 'cancelled' }
interface ClinicV2 { timeZone: string; today: string; now: string; doctors: string[] }

/**
 * Adapter for /api/v2: camelCase, ISO 8601 instants in the clinic's offset, ProblemDetails errors.
 * "Today", "now" and the doctor list come from the server, so the browser's own clock and zone no longer matter.
 */
@Injectable()
export class ClinicApiV2 extends ClinicApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v2';
  private readonly info$ = this.http.get<ClinicV2>(`${this.base}/clinic`).pipe(
    map((c): ClinicInfo => ({ today: c.today, now: c.now.slice(0, 16), doctors: c.doctors, timeZone: c.timeZone })),
    mapErrors,
    shareReplay({ bufferSize: 1, refCount: false }),
  );

  clinic(): Observable<ClinicInfo> { return this.info$; }

  searchClients(search: string): Observable<Client[]> {
    const params = search ? { search } : undefined;
    return this.http.get<ClientV2[]>(`${this.base}/clients`, { params }).pipe(map((rows) => rows.map(toClient)), mapErrors);
  }

  client(id: number): Observable<Client> {
    return this.http.get<ClientV2>(`${this.base}/clients/${id}`).pipe(map(toClient), mapErrors);
  }

  createClient(input: ClientInput): Observable<Client> {
    return this.http.post<ClientV2>(`${this.base}/clients`, input).pipe(map(toClient), mapErrors);
  }

  updateClient(id: number, input: ClientInput): Observable<Client> {
    return this.http.put<ClientV2>(`${this.base}/clients/${id}`, input).pipe(map(toClient), mapErrors);
  }

  day(date: string): Observable<Appointment[]> {
    return this.http.get<AppointmentV2[]>(`${this.base}/appointments`, { params: { date } }).pipe(map((rows) => rows.map(toAppointment)), mapErrors);
  }

  book(b: BookingInput): Observable<Appointment> {
    const body = { clientId: b.clientId, doctor: b.doctor, start: `${b.date}T${b.time}`, durationMinutes: b.durationMinutes, reason: b.reason };
    return this.http.post<AppointmentV2>(`${this.base}/appointments`, body).pipe(map(toAppointment), mapErrors);
  }

  cancel(id: number): Observable<Appointment> {
    return this.http.post<AppointmentV2>(`${this.base}/appointments/${id}/cancel`, null).pipe(map(toAppointment), mapErrors);
  }
}

const toClient = (c: ClientV2): Client => ({ id: c.id, fullName: c.fullName, phone: c.phone, email: c.email, dateOfBirth: c.dateOfBirth });

// The server sends instants in the clinic's own offset, so the first 16 characters are the clinic wall-clock time.
const toAppointment = (a: AppointmentV2): Appointment => ({
  id: a.id, clientId: a.clientId, clientName: a.clientName, doctor: a.doctor, start: a.start.slice(0, 16), end: a.end.slice(0, 16), reason: a.reason, status: a.status,
});
