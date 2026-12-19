// Fixed data both UIs receive during page-load measurement (same rows, v1 or v2 shape), so the numbers
// compare the front ends only. Served with Playwright's page.route, no network or back end involved.
const clients = [
  [1, 'Amelia Hart', '555-0101', 'amelia.hart@example.com', '1986-04-12', '2024-03-01T09:00:00'],
  [2, 'Daniel Okoro', '555-0102', 'd.okoro@example.com', '1979-11-30', '2024-03-04T10:15:00'],
  [3, 'Sofia Marin', '555-0103', null, '1992-07-08', '2024-04-17T14:20:00'],
  [4, 'Liam Adams', '555-0104', 'liam.adams@example.com', null, '2024-05-02T08:45:00'],
  [5, 'Grace Kim', '555-0105', 'grace.kim@example.com', '2001-01-23', '2024-06-11T16:05:00'],
  [6, 'Mateo Silva', '555-0106', null, '1968-09-14', '2024-08-29T11:30:00'],
  [7, 'Hannah Weber', '555-0107', 'h.weber@example.com', '1995-02-03', '2024-10-07T13:10:00'],
  [8, 'Noah Brennan', '555-0108', 'noah.b@example.com', '1988-12-19', '2025-01-15T09:40:00']
];

export function respond(url) {
  const u = new URL(url);
  const p = u.pathname.replace(/^.*\/api\//, '/api/');
  if (p === '/api/clients') {
    return clients.map(([Id, FullName, Phone, Email, dob, CreatedAt]) => ({ Id, FullName, Phone, Email, DateOfBirth: dob && `${dob}T00:00:00`, CreatedAt }));
  }
  if (p === '/api/v2/clients') {
    return clients.map(([id, fullName, phone, email, dateOfBirth, createdAt]) => ({ id, fullName, phone, email, dateOfBirth, createdAt: `${createdAt}+00:00` }));
  }
  if (p === '/api/appointments' || p === '/api/v2/appointments') return [];
  return null;
}
