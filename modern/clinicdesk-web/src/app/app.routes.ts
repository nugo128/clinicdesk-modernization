import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'appointments' },
  {
    path: 'appointments',
    title: 'Appointments · ClinicDesk',
    loadComponent: () => import('./features/appointments/appointments-page').then((m) => m.AppointmentsPage),
  },
  {
    path: 'clients',
    title: 'Clients · ClinicDesk',
    loadComponent: () => import('./features/clients/clients-page').then((m) => m.ClientsPage),
    children: [
      { path: '', loadComponent: () => import('./features/clients/client-empty').then((m) => m.ClientEmpty) },
      { path: 'new', title: 'New client · ClinicDesk', loadComponent: () => import('./features/clients/client-form').then((m) => m.ClientForm) },
      { path: ':id', loadComponent: () => import('./features/clients/client-form').then((m) => m.ClientForm) },
    ],
  },
  { path: '**', redirectTo: 'appointments' },
];
