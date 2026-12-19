import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subject, catchError, of, switchMap, map } from 'rxjs';
import { ClinicApi } from '../../core/clinic-api';
import { Appointment, ClinicInfo } from '../../core/models';
import { Icon } from '../../shared/icon';
import { addDays, hhmm, isDate, longDate, minutesOfDay } from '../../shared/time';
import { Toasts } from '../../shared/toast';
import { BookingDialog } from './booking-dialog';
import { ConfirmCancel } from './confirm-cancel';
import { DayGrid, SlotPick } from './day-grid';

@Component({
  selector: 'app-appointments-page',
  imports: [Icon, DayGrid, BookingDialog, ConfirmCancel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './appointments-page.html',
  styleUrl: './appointments-page.css',
})
export class AppointmentsPage {
  private readonly api = inject(ClinicApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  private readonly destroyRef = inject(DestroyRef);

  /** ?date=yyyy-MM-dd (router input binding). */
  readonly date = input<string>();

  protected readonly clinic = signal<ClinicInfo | null>(null);
  protected readonly appointments = signal<Appointment[]>([]);
  protected readonly loadedDay = signal<string | null>(null);
  protected readonly failed = signal(false);
  protected readonly lastChanged = signal<number | null>(null);
  private readonly reload$ = new Subject<string>();

  private readonly booking = viewChild.required(BookingDialog);
  private readonly confirm = viewChild.required(ConfirmCancel);

  protected readonly day = computed(() => (isDate(this.date()) ? this.date()! : this.clinic()?.today ?? null));
  protected readonly isToday = computed(() => !!this.day() && this.day() === this.clinic()?.today);
  protected readonly title = computed(() => (this.day() ? longDate(this.day()!) : ''));
  protected readonly booked = computed(() => this.appointments().filter((a) => a.status === 'booked'));
  protected readonly cancelled = computed(() => this.appointments().filter((a) => a.status === 'cancelled'));
  protected readonly nowMinutes = computed(() => (this.isToday() && this.clinic() ? minutesOfDay(this.clinic()!.now) : null));
  protected readonly hhmm = hhmm;

  constructor() {
    this.api.clinic().pipe(takeUntilDestroyed()).subscribe((c) => this.clinic.set(c));
    this.reload$
      .pipe(
        switchMap((day) => this.api.day(day).pipe(map((rows) => ({ day, rows, ok: true })), catchError(() => of({ day, rows: [] as Appointment[], ok: false })))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ day, rows, ok }) => {
        this.appointments.set(rows);
        this.failed.set(!ok);
        this.loadedDay.set(day);
      });
    effect(() => {
      const d = this.day();
      if (d) this.reload$.next(d);
    });
  }

  protected go(day: string | null) {
    if (day && isDate(day)) void this.router.navigate([], { queryParams: { date: day }, replaceUrl: false });
  }
  protected shift(days: number) { this.go(addDays(this.day()!, days)); }
  protected today() { this.go(this.clinic()?.today ?? null); }

  protected newBooking(pick?: SlotPick) { this.booking().open({ date: this.day()!, doctor: pick?.doctor, time: pick?.time }); }

  protected onBooked(a: Appointment) {
    this.toasts.show(`Booked ${a.clientName} with ${a.doctor} at ${hhmm(a.start)}.`);
    if (a.start.slice(0, 10) !== this.day()) this.go(a.start.slice(0, 10));
    else this.reload$.next(this.day()!);
  }

  protected askCancel(a: Appointment) { this.confirm().open(a); }

  protected doCancel(a: Appointment) {
    this.api.cancel(a.id).subscribe({
      next: () => { this.toasts.show('Appointment cancelled.'); this.reload$.next(this.day()!); },
      error: () => this.toasts.show('Could not cancel. Try again.', true),
    });
  }
}
