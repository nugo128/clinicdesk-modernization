/** Navigation during the strangler period. A screen that has not moved yet links to the legacy app at /legacy/. */
export interface NavItem { label: string; icon: string; route?: string; legacyHref?: string }

export const NAV: NavItem[] = [
  { label: 'Appointments', icon: 'calendar', legacyHref: '/legacy/#!/appointments' },
  { label: 'Clients', icon: 'users', route: '/clients' },
];
