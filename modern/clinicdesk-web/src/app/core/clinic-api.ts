import { Observable } from 'rxjs';
import { Appointment, BookingInput, Client, ClientInput, ClinicInfo } from './models';

/**
 * What the screens need from the back end. Screens never see the wire format: an adapter per API version
 * maps it. Switching the whole app from /api (v1) to /api/v2 is one provider change in app.config.ts.
 */
export abstract class ClinicApi {
  abstract clinic(): Observable<ClinicInfo>;
  abstract searchClients(search: string): Observable<Client[]>;
  abstract client(id: number): Observable<Client>;
  abstract createClient(input: ClientInput): Observable<Client>;
  abstract updateClient(id: number, input: ClientInput): Observable<Client>;
  abstract day(date: string): Observable<Appointment[]>;
  abstract book(input: BookingInput): Observable<Appointment>;
  abstract cancel(id: number): Observable<Appointment>;
}
