import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { ClinicApi } from './core/clinic-api';
import { ClinicApiV2 } from './core/clinic-api-v2';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch()),
    // Cutover (M5): the app talks to /api/v2. During the hybrid period (M4) this line was ClinicApiV1.
    { provide: ClinicApi, useClass: ClinicApiV2 },
  ],
};
