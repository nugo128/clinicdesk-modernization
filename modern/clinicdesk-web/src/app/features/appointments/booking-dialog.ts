import { KeyValuePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ClinicApi } from '../../core/clinic-api';
import { ApiError, Appointment, Client } from '../../core/models';
import { Icon } from '../../shared/icon';
import { SLOT_TIMES, longDate } from '../../shared/time';

export interface BookingPreset { date: string; doctor?: string; time?: string }

@Component({
  selector: 'app-booking-dialog',
  imports: [ReactiveFormsModule, KeyValuePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './booking-dialog.html',
  styles: `
    .row { display: grid; gap: 16px; }
    @media (min-width: 480px) { .row { grid-template-columns: 1fr 1fr; } }
    .form-alert p { margin: 4px 0 0; }
    .close { min-height: 44px; width: 44px; padding: 0; }
  `,
})
export class BookingDialog {
  private readonly api = inject(ClinicApi);
  readonly doctors = input.required<string[]>();
  readonly booked = output<Appointment>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly clients = signal<Client[]>([]);
  protected readonly saving = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly submitted = signal(false);
  protected readonly times = SLOT_TIMES;
  protected readonly durations = [15, 30, 45, 60];
  protected readonly longDate = longDate;

  protected readonly form = new FormGroup({
    clientId: new FormControl<number | null>(null, { validators: [Validators.required] }),
    doctor: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    date: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    time: new FormControl('09:00', { nonNullable: true, validators: [Validators.required] }),
    durationMinutes: new FormControl(30, { nonNullable: true }),
    reason: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
  });

  open(preset: BookingPreset) {
    this.error.set(null);
    this.submitted.set(false);
    this.form.reset({ clientId: null, doctor: preset.doctor ?? this.doctors()[0] ?? '', date: preset.date, time: preset.time ?? '09:00', durationMinutes: 30, reason: '' });
    this.clients.set([]);
    this.api.searchClients('').subscribe({
      next: (rows) => this.clients.set(rows),
      error: (e: ApiError) => this.error.set(new ApiError(e.status, 'Could not load the client list', 'Close this dialog and try again.')),
    });
    this.dialog().nativeElement.showModal();
  }

  close() { this.dialog().nativeElement.close(); }

  protected invalid(name: keyof typeof this.form.controls) {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  protected submit() {
    this.submitted.set(true);
    this.error.set(null);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.api.book({ clientId: v.clientId!, doctor: v.doctor, date: v.date, time: v.time, durationMinutes: v.durationMinutes, reason: v.reason.trim() })
      .subscribe({
        next: (a) => { this.saving.set(false); this.close(); this.booked.emit(a); },
        error: (e: ApiError) => { this.saving.set(false); this.error.set(e); },
      });
  }
}
