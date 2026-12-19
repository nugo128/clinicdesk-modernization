import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { ClinicApi } from './core/clinic-api';
import { ClinicApiV1 } from './core/clinic-api-v1';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch()),
    // Hybrid period: talk to the legacy-compatible v1 API (same data the legacy screens use).
    { provide: ClinicApi, useClass: ClinicApiV1 },
  ],
};
