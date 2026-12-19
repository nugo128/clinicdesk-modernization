/* ClinicDesk in-browser mock API, used ONLY by the GitHub Pages demo.
 * It answers /api/* (v1, legacy wire format) and /api/v2/* (new wire format) inside the browser, so the demo needs
 * no server. Data lives in localStorage and is shared by both UIs on the page. Not used by tests or the real app.
 * Rules mirror the .NET 10 API after the migration (half-open overlap check, validation as 400). */
(function () {
  'use strict';
  var KEY = 'clinicdesk-demo-v1';
  var DOCTORS = ['Dr. Amara Reyes', 'Dr. Jonas Lindqvist', 'Dr. Mei Tanaka'];
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var localDate = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var localTime = function (d) { return localDate(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
  var offset = function () { var m = -new Date().getTimezoneOffset(); return (m >= 0 ? '+' : '-') + pad(Math.floor(Math.abs(m) / 60)) + ':' + pad(Math.abs(m) % 60); };
  var at = function (day, minutes) { return day + 'T' + pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60) + ':00'; };

  function seed() {
    var today = localDate(new Date());
    var clients = [
      ['Amelia Hart', '555-0101', 'amelia.hart@example.com', '1986-04-12'], ['Daniel Okoro', '555-0102', 'd.okoro@example.com', '1979-11-30'],
      ['Sofia Marin', '555-0103', null, '1992-07-08'], ['Liam Adams', '555-0104', 'liam.adams@example.com', null],
      ['Grace Kim', '555-0105', 'grace.kim@example.com', '2001-01-23'], ['Mateo Silva', '555-0106', null, '1968-09-14'],
      ['Hannah Weber', '555-0107', 'h.weber@example.com', '1995-02-03'], ['Noah Brennan', '555-0108', 'noah.b@example.com', '1988-12-19']
    ].map(function (c, i) { return { id: i + 1, fullName: c[0], phone: c[1], email: c[2], dateOfBirth: c[3], createdAt: '2024-03-01T09:00:00' }; });
    var appts = [
      [1, 0, 540, 570, 'Annual check-up', 'booked'], [4, 0, 570, 600, 'Follow-up', 'booked'], [5, 1, 600, 645, 'Mole check', 'booked'],
      [2, 2, 660, 690, 'Vaccination', 'booked'], [3, 0, 780, 810, 'Blood test results', 'booked'], [7, 2, 840, 870, 'Travel advice', 'booked'],
      [8, 1, 870, 900, 'Physio referral', 'booked'], [6, 1, 840, 870, 'Back pain', 'cancelled']
    ].map(function (a, i) {
      return { id: i + 1, clientId: a[0], doctor: DOCTORS[a[1]], start: at(today, a[2]), end: at(today, a[3]), reason: a[4], status: a[5], createdAt: localTime(new Date()) };
    });
    return { clients: clients, appointments: appts };
  }

  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.clients) return s; } catch (e) { /* reseed */ } var d = seed(); save(d); return d; }
  function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
  window.clinicDeskMockReset = function () { localStorage.removeItem(KEY); };

  var nextId = function (rows) { return rows.reduce(function (m, r) { return Math.max(m, r.id); }, 0) + 1; };
  var clientName = function (d, id) { var c = d.clients.find(function (x) { return x.id === id; }); return c ? c.fullName : ''; };
  var overlaps = function (s1, e1, s2, e2) { return s1 < e2 && s2 < e1; };
  var addMin = function (wall, min) { var d = new Date(wall); d.setMinutes(d.getMinutes() + min); return localTime(d); };

  var json = function (status, body, type) { return { status: status, body: body === undefined ? '' : JSON.stringify(body), type: type || 'application/json; charset=utf-8' }; };
  var problem = function (status, title, detail, errors) {
    var b = { type: 'about:blank', title: title, status: status }; if (detail) b.detail = detail; if (errors) b.errors = errors;
    return json(status, b, 'application/problem+json');
  };

  // ---- shared rules ---------------------------------------------------------------------------
  function validateClient(c, strict) {
    var e = {};
    if (!c.fullName || !String(c.fullName).trim()) e.FullName = ['Full name is required.'];
    if (strict) {
      if (!c.phone || !/^[0-9 +().-]{6,40}$/.test(String(c.phone).trim())) e.Phone = ['Phone must have at least 6 digits.'];
      if (c.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) e.Email = ['Email is not a valid address.'];
      if (c.dateOfBirth && c.dateOfBirth > localDate(new Date())) e.DateOfBirth = ['Date of birth must be in the past.'];
    }
    return e;
  }
  function book(d, b, strict) {
    if (strict && DOCTORS.indexOf(b.doctor) < 0) return { field: 'doctor', msg: 'Unknown doctor.' };
    if (!(b.durationMinutes > 0)) return { duration: true };
    if (!b.start || isNaN(new Date(b.start))) return { field: 'start', msg: 'Use a date and time like 2031-03-10T10:00.' };
    var start = localTime(new Date(b.start)), end = addMin(start, b.durationMinutes);
    if (new Date(start) < new Date()) return { past: true };
    if (!d.clients.some(function (c) { return c.id === b.clientId; })) return { field: 'clientId', msg: 'The client does not exist.' };
    var clash = d.appointments.find(function (a) { return a.status === 'booked' && a.doctor === b.doctor && overlaps(start, end, a.start, a.end); });
    if (clash) return { clash: clash };
    var a = { id: nextId(d.appointments), clientId: b.clientId, doctor: b.doctor, start: start, end: end, reason: b.reason || '', status: 'booked', createdAt: localTime(new Date()) };
    d.appointments.push(a); save(d);
    return { ok: a };
  }
  var search = function (d, q) {
    q = (q || '').toLowerCase();
    return d.clients.filter(function (c) { return !q || c.fullName.toLowerCase().indexOf(q) >= 0 || (c.phone || '').toLowerCase().indexOf(q) >= 0; })
      .sort(function (a, b) { return a.fullName.localeCompare(b.fullName); });
  };
  var day = function (d, date) {
    return d.appointments.filter(function (a) { return a.start.slice(0, 10) === date; }).sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : a.id - b.id; });
  };

  // ---- v1 (legacy wire format) ---------------------------------------------------------------------
  var v1Client = function (c) { return { Id: c.id, FullName: c.fullName, Phone: c.phone, Email: c.email, DateOfBirth: c.dateOfBirth ? c.dateOfBirth + 'T00:00:00' : null, CreatedAt: c.createdAt }; };
  var v1Appt = function (d, a) { return { Id: a.id, ClientId: a.clientId, ClientName: clientName(d, a.clientId), Doctor: a.doctor, Start: a.start, End: a.end, Reason: a.reason, Status: a.status === 'booked' ? 'Booked' : 'Cancelled', CreatedAt: a.createdAt }; };
  var fromV1 = function (b) { return { fullName: b && b.FullName, phone: (b && b.Phone) || '', email: (b && b.Email) || null, dateOfBirth: b && b.DateOfBirth ? String(b.DateOfBirth).slice(0, 10) : null }; };

  function v1(method, path, q, body, d) {
    var m;
    if (path === '/api/clients' && method === 'GET') return json(200, search(d, q.get('search')).map(v1Client));
    if (path === '/api/clients' && method === 'POST') {
      var c = fromV1(body), e = validateClient(c, false);
      if (Object.keys(e).length) return problem(400, 'One or more validation errors occurred.', null, e);
      c.id = nextId(d.clients); c.fullName = c.fullName.trim(); c.createdAt = localTime(new Date()); d.clients.push(c); save(d);
      return json(201, v1Client(c));
    }
    if ((m = /^\/api\/clients\/(\d+)$/.exec(path))) {
      var found = d.clients.find(function (x) { return x.id === +m[1]; });
      if (!found) return json(404);
      if (method === 'GET') return json(200, v1Client(found));
      if (method === 'PUT') {
        var u = fromV1(body), ue = validateClient(u, false);
        if (Object.keys(ue).length) return problem(400, 'One or more validation errors occurred.', null, ue);
        Object.assign(found, u, { fullName: u.fullName.trim() }); save(d); return json(200, v1Client(found));
      }
    }
    if (path === '/api/appointments' && method === 'GET') return json(200, day(d, q.get('date') || localDate(new Date())).map(function (a) { return v1Appt(d, a); }));
    if (path === '/api/appointments' && method === 'POST') {
      var r = book(d, { clientId: +body.ClientId, doctor: body.Doctor, start: body.Start, durationMinutes: +body.DurationMinutes, reason: body.Reason }, false);
      if (r.ok) return json(201, v1Appt(d, r.ok));
      if (r.duration) return json(400, { Message: 'Duration must be positive.' });
      if (r.past) return json(400, { Message: 'Cannot book in the past.' });
      if (r.clash) return json(409, { Message: 'This time slot is already booked.' });
      var fe = {}; fe[r.field.charAt(0).toUpperCase() + r.field.slice(1)] = [r.msg];
      return problem(400, 'One or more validation errors occurred.', null, fe);
    }
    if ((m = /^\/api\/appointments\/(\d+)\/cancel$/.exec(path)) && method === 'POST') {
      var a = d.appointments.find(function (x) { return x.id === +m[1]; });
      if (!a) return json(404);
      a.status = 'cancelled'; save(d); return json(200, v1Appt(d, a));
    }
    return json(404, { Message: 'No HTTP resource was found that matches the request URI.' });
  }

  // ---- v2 ---------------------------------------------------------------------------------------------
  var withOffset = function (wall) { return wall + offset(); };
  var v2Client = function (c) { return { id: c.id, fullName: c.fullName, phone: c.phone, email: c.email, dateOfBirth: c.dateOfBirth, createdAt: withOffset(c.createdAt) }; };
  var v2Appt = function (d, a) { return { id: a.id, clientId: a.clientId, clientName: clientName(d, a.clientId), doctor: a.doctor, start: withOffset(a.start), end: withOffset(a.end), reason: a.reason, status: a.status, createdAt: withOffset(a.createdAt) }; };
  var camel = function (e) { var o = {}; Object.keys(e).forEach(function (k) { o[k.charAt(0).toLowerCase() + k.slice(1)] = e[k]; }); return o; };

  function v2(method, path, q, body, d) {
    var m;
    if (path === '/api/v2/clinic') {
      var now = new Date();
      return json(200, { timeZone: (Intl.DateTimeFormat().resolvedOptions().timeZone || 'local') + ' (your browser)', today: localDate(now), now: withOffset(localTime(now)), doctors: DOCTORS });
    }
    if (path === '/api/v2/doctors') return json(200, DOCTORS);
    if (path === '/api/v2/clients' && method === 'GET') return json(200, search(d, q.get('search')).map(v2Client));
    if (path === '/api/v2/clients' && method === 'POST') {
      var e = validateClient(body || {}, true);
      if (Object.keys(e).length) return problem(400, 'One or more validation errors occurred.', null, camel(e));
      var c = { id: nextId(d.clients), fullName: body.fullName.trim(), phone: body.phone.trim(), email: body.email || null, dateOfBirth: body.dateOfBirth || null, createdAt: localTime(new Date()) };
      d.clients.push(c); save(d); return json(201, v2Client(c));
    }
    if ((m = /^\/api\/v2\/clients\/(\d+)$/.exec(path))) {
      var found = d.clients.find(function (x) { return x.id === +m[1]; });
      if (!found) return problem(404, 'Not found');
      if (method === 'GET') return json(200, v2Client(found));
      if (method === 'PUT') {
        var ue = validateClient(body || {}, true);
        if (Object.keys(ue).length) return problem(400, 'One or more validation errors occurred.', null, camel(ue));
        Object.assign(found, { fullName: body.fullName.trim(), phone: body.phone.trim(), email: body.email || null, dateOfBirth: body.dateOfBirth || null }); save(d);
        return json(200, v2Client(found));
      }
    }
    if (path === '/api/v2/appointments' && method === 'GET') return json(200, day(d, q.get('date') || localDate(new Date())).map(function (a) { return v2Appt(d, a); }));
    if (path === '/api/v2/appointments' && method === 'POST') {
      var r = book(d, body || {}, true);
      if (r.ok) return json(201, v2Appt(d, r.ok));
      if (r.clash) return problem(409, 'Time slot already booked', r.clash.doctor + ' already has an appointment from ' + r.clash.start.slice(11, 16) + ' to ' + r.clash.end.slice(11, 16) + '.');
      if (r.duration) return problem(400, 'One or more validation errors occurred.', null, { durationMinutes: ['Duration must be positive.'] });
      if (r.past) return problem(400, 'One or more validation errors occurred.', null, { start: ['This time is already in the past at the clinic.'] });
      var fe = {}; fe[r.field] = [r.msg]; return problem(400, 'One or more validation errors occurred.', null, fe);
    }
    if ((m = /^\/api\/v2\/appointments\/(\d+)\/cancel$/.exec(path)) && method === 'POST') {
      var a = d.appointments.find(function (x) { return x.id === +m[1]; });
      if (!a) return problem(404, 'Not found');
      a.status = 'cancelled'; save(d); return json(200, v2Appt(d, a));
    }
    return problem(404, 'Not found');
  }

  function handle(method, url, bodyText) {
    var u = new URL(url, location.href);
    var path = u.pathname.replace(/^.*?(\/api\/)/, '/api/').replace(/\/+$/, '');
    var body = null;
    try { body = bodyText ? JSON.parse(bodyText) : null; } catch (e) { body = null; }
    var d = load();
    return path.indexOf('/api/v2') === 0 ? v2(method.toUpperCase(), path, u.searchParams, body, d) : v1(method.toUpperCase(), path, u.searchParams, body, d);
  }
  var isApi = function (url) { return /\/api\//.test(new URL(url, location.href).pathname); };

  // ---- fetch (Angular HttpClient withFetch) -------------------------------------------------------------
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!isApi(url)) return realFetch(input, init);
    var method = (init && init.method) || (input instanceof Request ? input.method : 'GET');
    var bodyP = init && init.body != null ? Promise.resolve(String(init.body)) : input instanceof Request ? input.text() : Promise.resolve('');
    return bodyP.then(function (text) {
      var r = handle(method, url, text);
      return new Promise(function (ok) { setTimeout(function () { ok(new Response(r.status === 204 || r.body === '' ? null : r.body, { status: r.status, headers: r.body === '' ? {} : { 'content-type': r.type } })); }, 120); });
    });
  };

  // ---- XMLHttpRequest (AngularJS $http) ---------------------------------------------------------------
  var open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send, setHeader = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.open = function (method, url) { this.__mock = isApi(url) ? { method: method, url: url } : null; return open.apply(this, arguments); };
  XMLHttpRequest.prototype.setRequestHeader = function () { if (this.__mock) return; return setHeader.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function (body) {
    if (!this.__mock) return send.apply(this, arguments);
    var xhr = this, r = handle(this.__mock.method, this.__mock.url, body);
    var define = function (k, v) { Object.defineProperty(xhr, k, { value: v, configurable: true }); };
    setTimeout(function () {
      define('readyState', 4); define('status', r.status); define('statusText', String(r.status));
      define('responseText', r.body); define('response', r.body); define('responseURL', new URL(xhr.__mock.url, location.href).href);
      define('getAllResponseHeaders', function () { return r.body === '' ? '' : 'content-type: ' + r.type + '\r\n'; });
      define('getResponseHeader', function (h) { return h.toLowerCase() === 'content-type' && r.body !== '' ? r.type : null; });
      if (typeof xhr.onreadystatechange === 'function') xhr.onreadystatechange(new Event('readystatechange'));
      if (typeof xhr.onload === 'function') xhr.onload(new ProgressEvent('load'));
      xhr.dispatchEvent(new ProgressEvent('loadend'));
    }, 120);
  };

  // ---- visible label ---------------------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    var tag = document.createElement('div');
    tag.textContent = 'Demo · in-browser mock API, no server';
    tag.setAttribute('role', 'note');
    tag.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:2147483647;font:500 13px/1.4 system-ui,sans-serif;' +
      'background:#1A1F1E;color:#F6F5F1;padding:4px 8px;border-radius:6px;opacity:.85;pointer-events:none';
    document.body.appendChild(tag);
    // keep the last rows and buttons reachable: the page can scroll past the label
    document.body.style.paddingBottom = '40px';
  });
})();
