import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of } from 'rxjs';
import { mapErrors } from './api-errors';
import { ClinicApi } from './clinic-api';
import { Appointment, BookingInput, Client, ClientInput, ClinicInfo } from './models';

interface ClientV1 { Id: number; FullName: string; Phone: string | null; Email: string | null; DateOfBirth: string | null; CreatedAt: string }
interface AppointmentV1 { Id: number; ClientId: number; ClientName: string; Doctor: string; Start: string; End: string; Reason: string | null; Status: 'Booked' | 'Cancelled' }

const DOCTORS = ['Dr. Amara Reyes', 'Dr. Jonas Lindqvist', 'Dr. Mei Tanaka'];

/** Adapter for the legacy-compatible /api (v1): PascalCase, wall-clock dates without offset. Used during the hybrid period. */
@Injectable()
export class ClinicApiV1 extends ClinicApi {
  private readonly http = inject(HttpClient);

  clinic(): Observable<ClinicInfo> {
    // v1 has no clinic endpoint; like the legacy UI, fall back to the browser's date.
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    const today = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
    return of({ today, now: `${today}T${p2(d.getHours())}:${p2(d.getMinutes())}`, doctors: DOCTORS, timeZone: null });
  }

  searchClients(search: string): Observable<Client[]> {
    const params = search ? { search } : undefined;
    return this.http.get<ClientV1[]>('/api/clients', { params }).pipe(map((rows) => rows.map(toClient)), mapErrors);
  }

  client(id: number): Observable<Client> {
    return this.http.get<ClientV1>(`/api/clients/${id}`).pipe(map(toClient), mapErrors);
  }

  createClient(input: ClientInput): Observable<Client> {
    return this.http.post<ClientV1>('/api/clients', toClientV1(input)).pipe(map(toClient), mapErrors);
  }

  updateClient(id: number, input: ClientInput): Observable<Client> {
    return this.http.put<ClientV1>(`/api/clients/${id}`, toClientV1(input)).pipe(map(toClient), mapErrors);
  }

  day(date: string): Observable<Appointment[]> {
    return this.http.get<AppointmentV1[]>('/api/appointments', { params: { date } }).pipe(map((rows) => rows.map(toAppointment)), mapErrors);
  }

  book(b: BookingInput): Observable<Appointment> {
    const body = { ClientId: b.clientId, Doctor: b.doctor, Start: `${b.date}T${b.time}:00`, DurationMinutes: b.durationMinutes, Reason: b.reason };
    return this.http.post<AppointmentV1>('/api/appointments', body).pipe(map(toAppointment), mapErrors);
  }

  cancel(id: number): Observable<Appointment> {
    return this.http.post<AppointmentV1>(`/api/appointments/${id}/cancel`, null).pipe(map(toAppointment), mapErrors);
  }
}

const toClient = (c: ClientV1): Client => ({
  id: c.Id, fullName: c.FullName, phone: c.Phone ?? '', email: c.Email, dateOfBirth: c.DateOfBirth ? c.DateOfBirth.slice(0, 10) : null,
});

const toClientV1 = (c: ClientInput) => ({ FullName: c.fullName, Phone: c.phone, Email: c.email || null, DateOfBirth: c.dateOfBirth || null });

const toAppointment = (a: AppointmentV1): Appointment => ({
  id: a.Id, clientId: a.ClientId, clientName: a.ClientName, doctor: a.Doctor, start: a.Start.slice(0, 16), end: a.End.slice(0, 16),
  reason: a.Reason ?? '', status: a.Status === 'Booked' ? 'booked' : 'cancelled',
});
