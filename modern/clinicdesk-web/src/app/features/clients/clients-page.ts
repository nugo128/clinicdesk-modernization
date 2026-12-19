import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subject, debounce, distinctUntilChanged, filter, map, switchMap, catchError, of, timer } from 'rxjs';
import { ClinicApi } from '../../core/clinic-api';
import { Client } from '../../core/models';
import { Icon } from '../../shared/icon';
import { ClientsState } from './clients-state';

@Component({
  selector: 'app-clients-page',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './clients-page.html',
  styleUrl: './clients-page.css',
})
export class ClientsPage {
  private readonly api = inject(ClinicApi);
  private readonly state = inject(ClientsState);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly query = signal('');
  protected readonly clients = signal<Client[]>([]);
  protected readonly loadedQuery = signal<string | null>(null);
  protected readonly failed = signal(false);
  private readonly search$ = new Subject<{ q: string; v: number }>();
  private lastQuery: string | null = null;

  private readonly url = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)), {
    initialValue: this.router.url,
  });
  /** On narrow screens the list hides while a client is open (list → detail). */
  protected readonly detailOpen = computed(() => /^\/clients\/[^/?]+/.test(this.url()));
  protected readonly countLabel = computed(() => {
    const n = this.clients().length;
    return this.query() ? `${n} found` : `${n} clients`;
  });

  constructor() {
    this.search$
      .pipe(
        // Wait for typing to pause, but load at once on first visit and after a save.
        debounce(({ q }) => {
          const typing = this.lastQuery !== null && q !== this.lastQuery;
          this.lastQuery = q;
          return timer(typing ? 200 : 0);
        }),
        distinctUntilChanged((a, b) => a.q === b.q && a.v === b.v),
        switchMap(({ q }) =>
          this.api.searchClients(q).pipe(
            map((rows) => ({ q, rows, ok: true })),
            catchError(() => of({ q, rows: [] as Client[], ok: false })),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ q, rows, ok }) => {
        this.clients.set(rows);
        this.failed.set(!ok);
        this.loadedQuery.set(q);
      });

    effect(() => this.search$.next({ q: this.query().trim(), v: this.state.version() }));
  }

  protected onSearch(value: string) { this.query.set(value); }
  protected clear() { this.query.set(''); }
}
