import { Injectable, signal } from '@angular/core';

/** Tells the list to reload after the form saves (replaces the legacy $rootScope 'clients:changed' event). */
@Injectable({ providedIn: 'root' })
export class ClientsState {
  readonly version = signal(0);
  changed() { this.version.update((v) => v + 1); }
}
