import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';

export interface ToastMessage { id: number; text: string; error: boolean }

@Injectable({ providedIn: 'root' })
export class Toasts {
  readonly current = signal<ToastMessage | null>(null);
  private seq = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  show(text: string, error = false) {
    clearTimeout(this.timer);
    this.current.set({ id: ++this.seq, text, error });
    this.timer = setTimeout(() => this.current.set(null), 4000);
  }
}

@Component({
  selector: 'app-toast-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-region" role="status" aria-live="polite">
      @if (toasts.current(); as t) {
        <div class="toast" [class.toast-error]="t.error">{{ t.text }}</div>
      }
    </div>`,
  styles: `
    .toast-region { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 20; width: max-content; max-width: min(440px, calc(100vw - 32px)); }
    .toast { background: var(--toast-bg); color: var(--toast-ink); border-radius: 10px; padding: 12px 16px; font: 500 15px/1.4 var(--font); box-shadow: var(--shadow-2); }
    .toast-error { border-left: 4px solid light-dark(#FF8A6E, #B8321B); }
    @media (prefers-reduced-motion: no-preference) { .toast { animation: toast-in 200ms var(--ease-out); } }
    @keyframes toast-in { from { opacity: 0; transform: translateY(8px); } }
    @media (max-width: 639px) { .toast-region { bottom: calc(76px + env(safe-area-inset-bottom)); } }
  `,
})
export class ToastHost {
  protected readonly toasts = inject(Toasts);
}
