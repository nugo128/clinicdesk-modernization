import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-client-empty',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card empty-pane">
      <app-icon name="user" [size]="40" />
      <h3>Select a client</h3>
      <p class="muted">Pick someone from the list to see and edit their details, or add a new client.</p>
      <a class="btn" routerLink="/clients/new"><app-icon name="plus" [size]="18" />New client</a>
    </div>`,
  styles: `
    .empty-pane { min-height: 420px; display: grid; place-content: center; justify-items: center; gap: 8px; padding: 32px; text-align: center; color: var(--muted); }
    h3 { color: var(--ink); font-size: 17px; }
    p { margin: 0 0 8px; max-width: 36ch; font-size: 14px; }
  `,
})
export class ClientEmpty {}
