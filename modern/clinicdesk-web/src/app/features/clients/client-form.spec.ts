import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { ClinicApi } from '../../core/clinic-api';
import { Client } from '../../core/models';
import { ClientForm } from './client-form';

const client = (id: number, fullName: string): Client => ({ id, fullName, phone: '555-0100', email: null, dateOfBirth: null });

describe('ClientForm', () => {
  it('ignores a late answer for the previous client when the id changes quickly', async () => {
    const pending = new Map<number, Subject<Client>>();
    const api = { client: (id: number) => { const s = new Subject<Client>(); pending.set(id, s); return s.asObservable(); } };
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ClinicApi, useValue: api }] });
    const fixture = TestBed.createComponent(ClientForm);

    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();

    pending.get(2)!.next(client(2, 'Bea Second'));
    pending.get(1)!.next(client(1, 'Al First'));   // arrives last, must be dropped
    fixture.detectChanges();

    const name = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#fullName')!;
    expect(name.value).toBe('Bea Second');
    expect(pending.get(1)!.observed).toBe(false);
  });
});
