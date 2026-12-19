// Legacy double: a transcription of the SAMPLE legacy Web API 2 controllers to Node + SQLite.
// Spec-derived, not the real legacy binary. See README.md in this folder.
// Usage: node --disable-warning=ExperimentalWarning tests/legacy-double/server.mjs [port]
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { serveFile } from '../../tools/serve-static.mjs';

const port = Number(process.argv[2] ?? process.env.PORT ?? 5100);
const webRoot = resolve(fileURLToPath(new URL('../../legacy/ClinicDesk.Web', import.meta.url)));
const db = new DatabaseSync(':memory:');

// ---- schema.sql, adapted to SQLite ----------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localDateTime = (d) => `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const now = () => localDateTime(new Date());           // DateTime.Now / GETDATE(): web server local time
const at = (minutes) => { const d = new Date(); d.setHours(0, minutes, 0, 0); return localDateTime(d); };

db.exec(`
CREATE TABLE Clients (
  Id INTEGER PRIMARY KEY AUTOINCREMENT, FullName TEXT NOT NULL CHECK (length(FullName) > 0),
  Phone TEXT NULL, Email TEXT NULL, DateOfBirth TEXT NULL, CreatedAt TEXT NOT NULL);
CREATE TABLE Appointments (
  Id INTEGER PRIMARY KEY AUTOINCREMENT, ClientId INTEGER NOT NULL REFERENCES Clients(Id), Doctor TEXT NOT NULL,
  Start TEXT NOT NULL, [End] TEXT NOT NULL, Reason TEXT NULL, Status TEXT NOT NULL, CreatedAt TEXT NOT NULL);
INSERT INTO Clients (FullName, Phone, Email, DateOfBirth, CreatedAt) VALUES
  ('Amelia Hart',  '555-0101', 'amelia.hart@example.com', '1986-04-12', '2024-03-01T09:00:00'),
  ('Daniel Okoro', '555-0102', 'd.okoro@example.com',     '1979-11-30', '2024-03-04T10:15:00'),
  ('Sofia Marin',  '555-0103', NULL,                      '1992-07-08', '2024-04-17T14:20:00'),
  ('Liam Adams',   '555-0104', 'liam.adams@example.com',  NULL,         '2024-05-02T08:45:00'),
  ('Grace Kim',    '555-0105', 'grace.kim@example.com',   '2001-01-23', '2024-06-11T16:05:00'),
  ('Mateo Silva',  '555-0106', NULL,                      '1968-09-14', '2024-08-29T11:30:00'),
  ('Hannah Weber', '555-0107', 'h.weber@example.com',     '1995-02-03', '2024-10-07T13:10:00'),
  ('Noah Brennan', '555-0108', 'noah.b@example.com',      '1988-12-19', '2025-01-15T09:40:00');
`);
const seed = db.prepare('INSERT INTO Appointments (ClientId, Doctor, Start, [End], Reason, Status, CreatedAt) VALUES (?,?,?,?,?,?,?)');
for (const [c, doc, s, e, reason, status] of [
  [1, 'Dr. Amara Reyes', 540, 570, 'Annual check-up', 'Booked'],
  [4, 'Dr. Amara Reyes', 570, 600, 'Follow-up', 'Booked'],
  [5, 'Dr. Jonas Lindqvist', 600, 645, 'Mole check', 'Booked'],
  [2, 'Dr. Mei Tanaka', 660, 690, 'Vaccination', 'Booked'],
  [3, 'Dr. Amara Reyes', 780, 810, 'Blood test results', 'Booked'],
  [6, 'Dr. Jonas Lindqvist', 840, 870, 'Back pain', 'Cancelled']
]) seed.run(c, doc, at(s), at(e), reason, status, now());

// ---- Db.cs ------------------------------------------------------------------------------------
const Db = {
  query: (sql) => db.prepare(sql).all(),
  scalar: (sql) => { const parts = sql.split(/;\s*/).filter(Boolean); let v; for (const p of parts) { const r = db.prepare(p).all(); v = r[0] && Object.values(r[0])[0]; } return v; },
  execute: (sql) => Number(db.prepare(sql).run().changes)
};

// ---- Web API 2 plumbing (status codes, error bodies, JSON settings) ---------------------------
class HttpError extends Error { constructor(status, body) { super(String(status)); this.status = status; this.body = body; } }
const fmt = (v) => (v == null ? null : String(v).replace(' ', 'T').slice(0, 19));        // DateFormatString yyyy-MM-ddTHH:mm:ss
const dateOnly = (v) => (v == null ? null : `${String(v).slice(0, 10)}T00:00:00`);
const mapClient = (r) => ({ Id: r.Id, FullName: r.FullName, Phone: r.Phone, Email: r.Email, DateOfBirth: dateOnly(r.DateOfBirth), CreatedAt: fmt(r.CreatedAt) });
const mapAppt = (r) => ({ Id: r.Id, ClientId: r.ClientId, ClientName: r.ClientName, Doctor: r.Doctor, Start: fmt(r.Start), End: fmt(r.End), Reason: r.Reason, Status: r.Status, CreatedAt: fmt(r.CreatedAt) });
const ok = (body, status = 200) => ({ status, body });
const notFound = () => ({ status: 404 });
const errorResponse = (status, message) => ({ status, body: { Message: message } });

// DateTime.Parse: accepts yyyy-MM-dd and yyyy-MM-ddTHH:mm(:ss); anything else throws (FormatException -> 500).
function parseDateTime(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(String(s ?? ''));
  if (!m) throw new Error('FormatException');
  const d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
  if (d.getMonth() !== +m[2] - 1) throw new Error('FormatException');
  return d;
}
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const addMinutes = (d, n) => new Date(d.getTime() + n * 60000);
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

// C# string concatenation turns null into "", so `?? ''` below mirrors that.
// ---- ClientsController.cs ------------------------------------------------------------------------
const Columns = 'Id, FullName, Phone, Email, DateOfBirth, CreatedAt';
const Str = (v) => (v == null || v === '' ? 'NULL' : "'" + v + "'");
const DateSql = (v) => (v == null || v === '' ? 'NULL' : "'" + localDate(parseDateTime(String(v).slice(0, 10))) + "'");

const clients = {
  get(search) {
    let sql = 'SELECT ' + Columns + ' FROM Clients';
    if (search) sql += " WHERE FullName LIKE '%" + search + "%' OR Phone LIKE '%" + search + "%'";
    sql += ' ORDER BY FullName';
    return ok(Db.query(sql).map(mapClient));
  },
  getById(id) {
    const rows = Db.query('SELECT ' + Columns + ' FROM Clients WHERE Id = ' + id).map(mapClient);
    return rows.length === 0 ? notFound() : ok(rows[0]);
  },
  post(client) {
    const name = client.FullName.trim();                     // TypeError (NullReferenceException) when missing
    const id = Db.scalar("INSERT INTO Clients (FullName, Phone, Email, DateOfBirth, CreatedAt) VALUES ('" + name + "', '" +
      (client.Phone ?? '') + "', " + Str(client.Email) + ', ' + DateSql(client.DateOfBirth) + ", '" + now() + "'); SELECT last_insert_rowid();");
    return ok(Db.query('SELECT ' + Columns + ' FROM Clients WHERE Id = ' + id).map(mapClient)[0], 201);
  },
  put(id, client) {
    const affected = Db.execute("UPDATE Clients SET FullName = '" + client.FullName.trim() + "', Phone = '" + (client.Phone ?? '') +
      "', Email = " + Str(client.Email) + ', DateOfBirth = ' + DateSql(client.DateOfBirth) + ' WHERE Id = ' + id);
    if (affected === 0) return notFound();
    return ok(Db.query('SELECT ' + Columns + ' FROM Clients WHERE Id = ' + id).map(mapClient)[0]);
  }
};

// ---- AppointmentsController.cs ---------------------------------------------------------------------
const Select = 'SELECT a.Id, a.ClientId, c.FullName AS ClientName, a.Doctor, a.Start, a.[End], a.Reason, a.Status, a.CreatedAt ' +
  'FROM Appointments a JOIN Clients c ON c.Id = a.ClientId ';

const appointments = {
  get(date) {
    const day = !date ? startOfDay(new Date()) : startOfDay(parseDateTime(date));
    return ok(Db.query(Select + "WHERE a.Start >= '" + localDate(day) + "' AND a.Start < '" + localDate(addDays(day, 1)) + "' ORDER BY a.Start, a.Id").map(mapAppt));
  },
  post(req) {
    const duration = Number.parseInt(req.DurationMinutes ?? 0, 10) || 0;
    const start = req.Start == null ? new Date(1, 0, 1) : parseDateTime(req.Start);  // default(DateTime) when missing
    if (duration <= 0) return errorResponse(400, 'Duration must be positive.');
    if (start < new Date()) return errorResponse(400, 'Cannot book in the past.');
    const end = addMinutes(start, duration);
    const sameDay = Db.query("SELECT Start, [End] FROM Appointments WHERE Doctor = '" + (req.Doctor ?? '') + "' AND Status = 'Booked' " +
      "AND Start >= '" + localDate(start) + "' AND Start < '" + localDate(addDays(start, 1)) + "'");
    for (const row of sameDay) {
      const s = parseDateTime(row.Start), e = parseDateTime(row.End);
      if (start <= e && end >= s) return errorResponse(409, 'This time slot is already booked.');
    }
    const id = Db.scalar('INSERT INTO Appointments (ClientId, Doctor, Start, [End], Reason, Status, CreatedAt) VALUES (' +
      (Number.parseInt(req.ClientId ?? 0, 10) || 0) + ", '" + (req.Doctor ?? '') + "', '" + localDateTime(start) + "', '" + localDateTime(end) + "', '" +
      (req.Reason ?? '') + "', 'Booked', '" + now() + "'); SELECT last_insert_rowid();");
    const saved = Db.query(Select + 'WHERE a.Id = ' + id).map(mapAppt)[0];
    // SmsReminderService.SendBookingReminder: SmsEnabled=false in Web.config, so it returns at once.
    return ok(saved, 201);
  },
  cancel(id) {
    const affected = Db.execute("UPDATE Appointments SET Status = 'Cancelled' WHERE Id = " + id);
    if (affected === 0) return notFound();
    return ok(Db.query(Select + 'WHERE a.Id = ' + id).map(mapAppt)[0]);
  }
};
db.exec('PRAGMA foreign_keys = ON');

// ---- routing (attribute routes from the controllers) -------------------------------------------------
async function readJson(req) {
  let text = '';
  for await (const chunk of req) text += chunk;
  if (!text) return null;
  return JSON.parse(text);
}

async function route(req, url) {
  const p = url.pathname.replace(/\/+$/, '').toLowerCase();
  const m = req.method;
  let r;
  if (p === '/api/clients' && m === 'GET') return clients.get(url.searchParams.get('search'));
  if (p === '/api/clients' && m === 'POST') return clients.post(await readJson(req));
  if ((r = /^\/api\/clients\/(\d+)$/.exec(p))) {
    if (m === 'GET') return clients.getById(Number(r[1]));
    if (m === 'PUT') return clients.put(Number(r[1]), await readJson(req));
  }
  if (p === '/api/appointments' && m === 'GET') return appointments.get(url.searchParams.get('date'));
  if (p === '/api/appointments' && m === 'POST') return appointments.post(await readJson(req));
  if ((r = /^\/api\/appointments\/(\d+)\/cancel$/.exec(p)) && m === 'POST') return appointments.cancel(Number(r[1]));
  return errorResponse(404, `No HTTP resource was found that matches the request URI '${url.href}'.`);
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.toLowerCase().startsWith('/api/')) {
    let result;
    try { result = await route(req, url); }
    catch { result = errorResponse(500, 'An error has occurred.'); }   // IncludeErrorDetailPolicy.Never
    if (result.body === undefined) { res.writeHead(result.status, { 'content-length': 0 }).end(); return; }
    const json = JSON.stringify(result.body);
    res.writeHead(result.status, { 'content-type': 'application/json; charset=utf-8' }).end(json);
    return;
  }
  if (!(await serveFile(webRoot, url.pathname, res))) res.writeHead(404, { 'content-type': 'text/html' }).end('<h1>404</h1>');
}).listen(port, '127.0.0.1', () => console.log(`legacy double (spec-derived) on http://127.0.0.1:${port}/`));
