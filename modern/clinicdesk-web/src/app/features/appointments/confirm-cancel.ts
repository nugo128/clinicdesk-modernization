import { ChangeDetectionStrategy, Component, ElementRef, output, signal, viewChild } from '@angular/core';
import { Appointment } from '../../core/models';
import { hhmm } from '../../shared/time';

@Component({
  selector: 'app-confirm-cancel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="sheet confirm" aria-labelledby="cancel-title" aria-describedby="cancel-desc">
      @if (target(); as a) {
        <div class="sheet-body">
          <h2 id="cancel-title">Cancel this appointment?</h2>
          <p id="cancel-desc" class="muted">{{ a.clientName }} with {{ a.doctor }}, {{ hhmm(a.start) }}–{{ hhmm(a.end) }}. The slot becomes free again.</p>
        </div>
        <div class="sheet-foot">
          <button type="button" class="btn btn-ghost" (click)="close()" autofocus>Keep appointment</button>
          <button type="button" class="btn btn-danger" (click)="confirm(a)">Cancel appointment</button>
        </div>
      }
    </dialog>`,
  styles: `.confirm { width: min(440px, calc(100vw - 32px)); height: auto; border-radius: 14px; margin: auto; } h2 { font-size: 20px; } p { margin: 0; }`,
})
export class ConfirmCancel {
  readonly confirmed = output<Appointment>();
  protected readonly target = signal<Appointment | null>(null);
  protected readonly hhmm = hhmm;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(a: Appointment) {
    this.target.set(a);
    this.dialog().nativeElement.showModal();
  }

  close() { this.dialog().nativeElement.close(); }

  protected confirm(a: Appointment) {
    this.close();
    this.confirmed.emit(a);
  }
}
