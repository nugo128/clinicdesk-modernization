import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { Appointment } from '../../core/models';
import { Icon } from '../../shared/icon';
import { hhmm, initials, minutesOfDay } from '../../shared/time';

const START = 8 * 60;
const END = 18 * 60;
const SLOT = 15;

export interface SlotPick { doctor: string; time: string }

/** Doctor columns × 15-minute rows. Booked appointments only; cancelled ones are listed under the grid. */
@Component({
  selector: 'app-day-grid',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './day-grid.html',
  styleUrl: './day-grid.css',
})
export class DayGrid {
  readonly doctors = input.required<string[]>();
  readonly appointments = input.required<Appointment[]>();
  /** Minutes since midnight at the clinic, or null when the day shown is not today. */
  readonly nowMinutes = input<number | null>(null);
  readonly cancel = output<Appointment>();
  readonly pick = output<SlotPick>();

  protected readonly hours = Array.from({ length: (END - START) / 60 }, (_, i) => START / 60 + i);
  protected readonly rows = (END - START) / SLOT;
  protected readonly initials = initials;
  protected readonly hhmm = hhmm;

  /** Phones get an agenda list instead of the grid (one column of cards, 44px targets). */
  protected readonly wide = signal(true);
  protected readonly agenda = computed(() =>
    this.appointments().filter((a) => a.status === 'booked').sort((a, b) => a.start.localeCompare(b.start) || a.doctor.localeCompare(b.doctor)),
  );
  protected minutes(a: Appointment) { return minutesOfDay(a.end) - minutesOfDay(a.start); }

  constructor() {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia('(min-width: 640px)');
    this.wide.set(mq.matches);
    const onChange = (e: MediaQueryListEvent) => this.wide.set(e.matches);
    mq.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() => mq.removeEventListener('change', onChange));
  }

  protected readonly columns = computed(() =>
    this.doctors().map((doctor) => {
      const items = this.appointments().filter((a) => a.doctor === doctor && a.status === 'booked');
      return { doctor, items, upNext: this.upNext(items) };
    }),
  );

  protected readonly nowTop = computed(() => {
    const now = this.nowMinutes();
    return now === null || now < START || now > END ? null : ((now - START) / SLOT) * 28;
  });

  protected top(a: Appointment) { return ((Math.max(minutesOfDay(a.start), START) - START) / SLOT) * 28 + 1; }

  protected height(a: Appointment) {
    const from = Math.max(minutesOfDay(a.start), START);
    const to = Math.min(minutesOfDay(a.end), END);
    return Math.max(((to - from) / SLOT) * 28 - 2, 24);
  }

  protected size(a: Appointment) {
    const d = minutesOfDay(a.end) - minutesOfDay(a.start);
    return d <= 15 ? 'd15' : d <= 30 ? 'd30' : 'dL';
  }

  protected label(h: number) { return `${String(h).padStart(2, '0')}:00`; }

  protected onColumnClick(event: MouseEvent, doctor: string) {
    if ((event.target as HTMLElement).closest('.appt')) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const slot = Math.floor((event.clientY - rect.top) / 28);
    const m = START + Math.min(Math.max(slot, 0), this.rows - 1) * SLOT;
    this.pick.emit({ doctor, time: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` });
  }

  /** The first booked appointment that has not started more than 15 minutes ago gets the one loud button. */
  private upNext(items: Appointment[]): number | null {
    const now = this.nowMinutes();
    if (now === null) return null;
    return items.find((a) => minutesOfDay(a.start) >= now - 15)?.id ?? null;
  }
}
