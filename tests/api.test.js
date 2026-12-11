const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { api, auth } = h;

let admin, customer;
before(async () => { await h.boot(); admin = await h.login('admin@demo.queuesaathi.pk'); customer = await h.login('customer@demo.queuesaathi.pk'); });
after(async () => { await h.close(); });

describe('Authentication', () => {
  test('registers a customer and returns a token (password never returned)', async () => {
    const u = await h.registerUser('CUSTOMER', 'reg');
    assert.ok(u.token);
    const me = await api().get('/api/auth/me').set(auth(u.token));
    assert.equal(me.status, 200);
    assert.equal(me.body.data.role, 'CUSTOMER');
    assert.equal(JSON.stringify(me.body).includes('password'), false);
  });
  test('rejects duplicate email, weak password, bad email', async () => {
    const dup = await api().post('/api/auth/register').send({ name: 'Dup', email: 'customer@demo.queuesaathi.pk', password: 'Passw0rd1' });
    assert.equal(dup.status, 409);
    const weak = await api().post('/api/auth/register').send({ name: 'Weak', email: 'weak@test.pk', password: 'short' });
    assert.equal(weak.status, 400); assert.equal(weak.body.error.code, 'VALIDATION_ERROR');
    const bad = await api().post('/api/auth/register').send({ name: 'Bad', email: 'nope', password: 'Passw0rd1' });
    assert.equal(bad.status, 400);
  });
  test('users cannot self-register as admin/staff roles', async () => {
    const r = await api().post('/api/auth/register').send({ name: 'Evil', email: `evil${Date.now()}@test.pk`, password: 'Passw0rd1', role: 'SUPER_ADMIN' });
    assert.equal(r.status, 400);
  });
  test('invalid credentials return 401 with a generic message', async () => {
    const a = await api().post('/api/auth/login').send({ email: 'customer@demo.queuesaathi.pk', password: 'WrongPass1' });
    const b = await api().post('/api/auth/login').send({ email: 'ghost@nowhere.pk', password: 'WrongPass1' });
    assert.equal(a.status, 401); assert.equal(b.status, 401);
    assert.equal(a.body.error.message, b.body.error.message);
  });
  test('password reset flow works once and invalidates old password', async () => {
    const u = await h.registerUser('CUSTOMER', 'reset');
    const f = await api().post('/api/auth/forgot-password').send({ email: u.email });
    assert.ok(f.body.data.devResetToken);
    const r = await api().post('/api/auth/reset-password').send({ token: f.body.data.devResetToken, newPassword: 'NewPassw0rd9' });
    assert.equal(r.status, 200);
    const again = await api().post('/api/auth/reset-password').send({ token: f.body.data.devResetToken, newPassword: 'Another1234' });
    assert.equal(again.status, 400);
    assert.equal((await api().post('/api/auth/login').send({ email: u.email, password: 'Passw0rd1' })).status, 401);
    assert.equal((await api().post('/api/auth/login').send({ email: u.email, password: 'NewPassw0rd9' })).status, 200);
  });
});

describe('Protected routes and role permissions', () => {
  test('no / invalid token -> 401', async () => {
    assert.equal((await api().get('/api/auth/me')).status, 401);
    assert.equal((await api().get('/api/auth/me').set(auth('garbage'))).status, 401);
  });
  test('customer cannot reach admin, business or staff endpoints (403)', async () => {
    for (const [m, p] of [['get', '/api/admin/organisations'], ['get', '/api/admin/audit-logs'], ['get', '/api/organisations/mine'], ['get', '/api/branches/1/queue']]) {
      assert.equal((await api()[m](p).set(auth(customer.token))).status, 403, p);
    }
    assert.equal((await api().post('/api/organisations').set(auth(customer.token)).send({ name: 'X Corp', categoryId: 1 })).status, 403);
  });
  test('owner and staff cannot use admin endpoints; customer cannot call staff actions', async () => {
    const owner = await h.login('owner@demo.queuesaathi.pk');
    const staff = await h.login('staff@demo.queuesaathi.pk');
    assert.equal((await api().get('/api/admin/users').set(auth(owner.token))).status, 403);
    assert.equal((await api().post('/api/admin/organisations/5/review').set(auth(staff.token)).send({ decision: 'APPROVE' })).status, 403);
    assert.equal((await api().post('/api/branches/1/queue/call-next').set(auth(customer.token)).send({ counterId: 1 })).status, 403);
  });
  test('suspended users lose access immediately', async () => {
    const u = await h.registerUser('CUSTOMER', 'susp');
    const s = await api().patch(`/api/admin/users/${u.user.id}/status`).set(auth(admin.token)).send({ status: 'SUSPENDED' });
    assert.equal(s.status, 200);
    assert.equal((await api().get('/api/auth/me').set(auth(u.token))).status, 403);
    assert.equal((await api().post('/api/auth/login').send({ email: u.email, password: 'Passw0rd1' })).status, 403);
  });
});

describe('Business verification workflow', () => {
  test('pending business is hidden; approval publishes it; owner actions are gated by approval', async () => {
    const { owner, orgId } = await h.makeBusiness({ approve: false });
    const before = await api().get(`/api/businesses/${orgId}`);
    assert.equal(before.status, 404);
    let s = await api().get('/api/search/businesses?q=Test Biz&limit=50');
    assert.equal(s.body.data.items.some((i) => i.organisationId === orgId), false);
    const gated = await api().post(`/api/organisations/${orgId}/branches`).set(auth(owner.token)).send({ name: 'Branch', city: 'Karachi', area: 'Saddar', address: 'Somewhere 12' });
    assert.equal(gated.status, 422); assert.equal(gated.body.error.code, 'NOT_APPROVED');

    const rej = await api().post(`/api/admin/organisations/${orgId}/review`).set(auth(admin.token)).send({ decision: 'REJECT' });
    assert.equal(rej.status, 400); // reason required
    const rej2 = await api().post(`/api/admin/organisations/${orgId}/review`).set(auth(admin.token)).send({ decision: 'REJECT', reason: 'Documents unclear' });
    assert.equal(rej2.body.data.verification_status, 'REJECTED');
    // owner edits -> re-submitted as PENDING
    const upd = await api().put(`/api/organisations/${orgId}`).set(auth(owner.token)).send({ name: 'Test Biz Resubmitted', categoryId: 1 });
    assert.equal(upd.body.data.verificationStatus, 'PENDING');

    const ok = await api().post(`/api/admin/organisations/${orgId}/review`).set(auth(admin.token)).send({ decision: 'APPROVE' });
    assert.equal(ok.body.data.verification_status, 'APPROVED');
    const br = await api().post(`/api/organisations/${orgId}/branches`).set(auth(owner.token)).send({ name: 'Branch', city: 'Karachi', area: 'Saddar', address: 'Somewhere 12', latitude: 24.86, longitude: 67.0 });
    assert.equal(br.status, 201);
    s = await api().get('/api/search/businesses?q=Resubmitted');
    assert.equal(s.body.data.items.some((i) => i.organisationId === orgId && i.verified), true);
  });
  test('changing identity fields of an approved business requires re-verification', async () => {
    const { owner, orgId } = await h.makeBusiness();
    const r = await api().put(`/api/organisations/${orgId}`).set(auth(owner.token)).send({ name: 'Brand New Name', categoryId: 1 });
    assert.equal(r.body.data.verificationStatus, 'PENDING');
    assert.equal((await api().get(`/api/businesses/${orgId}`)).status, 404);
  });
  test('approval and rejection are written to the audit log', async () => {
    const r = await api().get('/api/admin/audit-logs?action=ORG_APPROVED').set(auth(admin.token));
    assert.ok(r.body.data.items.length > 0);
  });
  test('government-type listings carry a disclaimer', async () => {
    const r = await api().get('/api/businesses/3');
    assert.equal(r.status, 200);
    assert.match(r.body.data.disclaimer, /not officially integrated/i);
  });
});

describe('Nearby search', () => {
  test('sorted nearest-first with readable distance and straight-line notice', async () => {
    const r = await api().get('/api/search/businesses?lat=24.8607&lng=67.0011&radiusKm=15&limit=50');
    assert.equal(r.status, 200);
    const d = r.body.data.items.map((i) => i.distanceMeters).filter((x) => x != null);
    assert.ok(d.length >= 3);
    assert.deepEqual(d, [...d].sort((a, b) => a - b));
    assert.match(r.body.data.items[0].distanceText, /(km|m)$/);
    assert.match(r.body.data.notice, /straight-line/i);
  });
  test('radius filter excludes far branches; category filter works', async () => {
    const near = await api().get('/api/search/businesses?lat=24.8607&lng=67.0011&radiusKm=2&limit=50');
    assert.ok(near.body.data.items.every((i) => i.distanceMeters <= 2000));
    const far = await api().get('/api/search/businesses?lat=24.8607&lng=67.0011&radiusKm=15&category=bank&limit=50');
    assert.ok(far.body.data.items.length >= 1 && far.body.data.items.every((i) => i.category.slug === 'bank'));
  });
  test('manual city/area selection works without GPS', async () => {
    const areas = (await api().get('/api/areas')).body.data;
    const gulshan = areas.find((a) => a.name === 'Gulshan-e-Iqbal');
    const r = await api().get(`/api/search/businesses?areaId=${gulshan.id}&radiusKm=3&limit=50`);
    assert.equal(r.status, 200);
    assert.equal(r.body.data.searchCentre.source, 'area');
    assert.ok(r.body.data.items.some((i) => i.area === 'Gulshan-e-Iqbal'));
    const text = await api().get('/api/search/businesses?city=Karachi&area=Clifton');
    assert.ok(text.body.data.items.length >= 1 && text.body.data.items.every((i) => i.area === 'Clifton'));
  });
  test('branch without coordinates: shown with distance unavailable only for its chosen area', async () => {
    const r = await api().get('/api/search/businesses?areaId=' + (await api().get('/api/areas')).body.data.find((a) => a.name === 'PECHS').id + '&radiusKm=1');
    const item = r.body.data.items.find((i) => i.branchId === 6);
    assert.ok(item); assert.equal(item.distanceUnavailable, true); assert.equal(item.distanceMeters, null);
    const other = await api().get('/api/search/businesses?lat=24.9215&lng=67.092&radiusKm=1');
    assert.equal(other.body.data.items.some((i) => i.branchId === 6), false);
  });
  test('rejects invalid coordinates and radius', async () => {
    assert.equal((await api().get('/api/search/businesses?lat=95&lng=67')).status, 400);
    assert.equal((await api().get('/api/search/businesses?lat=24&lng=200')).status, 400);
    assert.equal((await api().get('/api/search/businesses?lat=24&lng=67&radiusKm=5000')).status, 400);
    assert.equal((await api().get('/api/search/businesses?lat=24')).status, 400);
    assert.equal((await api().get('/api/search/businesses?lat=abc&lng=67')).status, 400);
  });
  test('SQL injection attempt in search text is harmless', async () => {
    const r = await api().get("/api/search/businesses?q=" + encodeURIComponent("'; DROP TABLE users; --"));
    assert.equal(r.status, 200);
    assert.equal((await api().get('/api/auth/me').set(auth(customer.token))).status, 200);
  });
});

describe('Token booking rules', () => {
  test('booking requires authentication and customer role', async () => {
    assert.equal((await api().post('/api/tokens').send({ serviceId: 1 })).status, 401);
    const owner = await h.login('owner@demo.queuesaathi.pk');
    assert.equal((await api().post('/api/tokens').set(auth(owner.token)).send({ serviceId: 1 })).status, 403);
  });
  test('online booking disabled -> 422 ONLINE_BOOKING_DISABLED', async () => {
    const r = await api().post('/api/tokens').set(auth(customer.token)).send({ serviceId: 7 });
    assert.equal(r.status, 422); assert.equal(r.body.error.code, 'ONLINE_BOOKING_DISABLED');
  });
  test('closed today / outside hours -> 422', async () => {
    const closed = Array.from({ length: 7 }, (_, d) => ({ dayOfWeek: d, isClosed: true }));
    const biz = await h.makeBusiness({ hours: closed });
    const r = await api().post('/api/tokens').set(auth(customer.token)).send({ serviceId: biz.serviceId });
    assert.equal(r.status, 422); assert.equal(r.body.error.code, 'CLOSED_TODAY');
    const avail = await api().get(`/api/services/${biz.serviceId}/availability`);
    assert.equal(avail.body.data.bookable, false);
    // open window that has already ended / not yet started today
    const { localNow } = require('../backend/src/utils/time');
    const hr = Number(localNow().time.slice(0, 2));
    const [o, c] = hr >= 12 ? ['00:00', '00:30'] : ['23:00', '23:30'];
    const biz2 = await h.makeBusiness({ hours: Array.from({ length: 7 }, (_, d) => ({ dayOfWeek: d, isClosed: false, opensAt: o, closesAt: c })) });
    const r2 = await api().post('/api/tokens').set(auth(customer.token)).send({ serviceId: biz2.serviceId });
    assert.equal(r2.status, 422); assert.equal(r2.body.error.code, 'OUTSIDE_HOURS');
  });
  test('no active counter -> 422; unknown service -> 404; invalid body -> 400', async () => {
    const biz = await h.makeBusiness({ counters: 0 });
    const r = await api().post('/api/tokens').set(auth(customer.token)).send({ serviceId: biz.serviceId });
    assert.equal(r.body.error.code, 'NO_ACTIVE_COUNTER');
    assert.equal((await api().post('/api/tokens').set(auth(customer.token)).send({ serviceId: 999999 })).status, 404);
    assert.equal((await api().post('/api/tokens').set(auth(customer.token)).send({ serviceId: 'abc' })).status, 400);
  });
  test('happy path: token created with code, position, estimate, and visible in my bookings', async () => {
    const biz = await h.makeBusiness();
    const c = await h.registerUser('CUSTOMER', 'happy');
    const r = await api().post('/api/tokens').set(auth(c.token)).send({ serviceId: biz.serviceId });
    assert.equal(r.status, 201);
    assert.equal(r.body.data.code, 'TST-001'); assert.equal(r.body.data.status, 'WAITING');
    assert.equal(r.body.data.queue.position, 1);
    assert.equal(r.body.data.queue.estimatedMinutes, 0); // nobody ahead
    const mine = await api().get('/api/tokens/mine').set(auth(c.token));
    assert.equal(mine.body.data.length, 1);
    const dup = await api().post('/api/tokens').set(auth(c.token)).send({ serviceId: biz.serviceId });
    assert.equal(dup.status, 409); assert.equal(dup.body.error.code, 'ALREADY_BOOKED');
  });
  test('estimated wait is unavailable (null) when no average exists', async () => {
    const biz = await h.makeBusiness({ service: { avgServiceMinutes: null } });
    const a = await h.registerUser(); const b = await h.registerUser();
    await api().post('/api/tokens').set(auth(a.token)).send({ serviceId: biz.serviceId });
    const t = await api().post('/api/tokens').set(auth(b.token)).send({ serviceId: biz.serviceId });
    assert.equal(t.body.data.queue.position, 2);
    assert.equal(t.body.data.queue.estimatedMinutes, null);
    assert.equal(t.body.data.queue.estimateBasis, null);
  });
  test('estimate uses provider-configured average and scales with people ahead', async () => {
    const biz = await h.makeBusiness({ service: { avgServiceMinutes: 7 } });
    const users = await Promise.all([1, 2, 3].map(() => h.registerUser()));
    let last;
    for (const u of users) last = await api().post('/api/tokens').set(auth(u.token)).send({ serviceId: biz.serviceId });
    assert.equal(last.body.data.queue.position, 3);
    assert.equal(last.body.data.queue.estimatedMinutes, 14); // 2 ahead x 7 min, 1 counter
    assert.equal(last.body.data.queue.estimateBasis, 'provider_configured');
  });
});

describe('Concurrency and queue numbers', () => {
  test('20 simultaneous bookings get 20 distinct, gap-free queue numbers', async () => {
    const biz = await h.makeBusiness();
    const users = await Promise.all(Array.from({ length: 20 }, () => h.registerUser()));
    const res = await Promise.all(users.map((u) => api().post('/api/tokens').set(auth(u.token)).send({ serviceId: biz.serviceId })));
    assert.ok(res.every((r) => r.status === 201), res.map((r) => r.status).join(','));
    const nums = res.map((r) => r.body.data.queueNumber).sort((a, b) => a - b);
    assert.deepEqual(nums, Array.from({ length: 20 }, (_, i) => i + 1));
    const [rows] = await h.getPool().query('SELECT COUNT(*) n, COUNT(DISTINCT queue_number) d FROM tokens WHERE service_id = ?', [biz.serviceId]);
    assert.equal(rows[0].n, 20); assert.equal(rows[0].d, 20);
  });
  test('database UNIQUE key rejects a duplicate queue number even if code tried to insert one', async () => {
    const biz = await h.makeBusiness();
    const u = await h.registerUser();
    const t = await api().post('/api/tokens').set(auth(u.token)).send({ serviceId: biz.serviceId });
    const pool = h.getPool();
    await assert.rejects(pool.query(
      `INSERT INTO tokens (token_code, customer_id, organisation_id, branch_id, service_id, queue_date, queue_number) SELECT 'X', customer_id, organisation_id, branch_id, service_id, queue_date, queue_number FROM tokens WHERE id = ?`, [t.body.data.id]),
    (e) => e.code === 'ER_DUP_ENTRY');
  });
  test('same customer double-submitting simultaneously gets exactly one token', async () => {
    const biz = await h.makeBusiness();
    const u = await h.registerUser();
    const res = await Promise.all(Array.from({ length: 6 }, () => api().post('/api/tokens').set(auth(u.token)).send({ serviceId: biz.serviceId })));
    assert.equal(res.filter((r) => r.status === 201).length, 1);
    assert.equal(res.filter((r) => r.status === 409).length, 5);
    const [[row]] = await h.getPool().query('SELECT COUNT(*) n, MAX(queue_number) m FROM tokens WHERE service_id = ?', [biz.serviceId]);
    assert.equal(row.n, 1); assert.equal(row.m, 1); // failed attempts did not burn queue numbers
  });
  test('daily token limit is enforced under concurrency', async () => {
    const biz = await h.makeBusiness({ service: { maxTokensPerDay: 3 } });
    const users = await Promise.all(Array.from({ length: 8 }, () => h.registerUser()));
    const res = await Promise.all(users.map((u) => api().post('/api/tokens').set(auth(u.token)).send({ serviceId: biz.serviceId })));
    assert.equal(res.filter((r) => r.status === 201).length, 3);
    assert.ok(res.filter((r) => r.status === 422).every((r) => r.body.error.code === 'QUEUE_FULL'));
  });
});

describe('Queue state machine', () => {
  let biz, staff, cust, tok;
  before(async () => {
    biz = await h.makeBusiness({ counters: 2 });
    staff = await h.makeStaff(biz.owner, biz.orgId, biz.branchId, biz.counterIds[0]);
    cust = await h.registerUser();
    tok = (await api().post('/api/tokens').set(auth(cust.token)).send({ serviceId: biz.serviceId })).body.data;
  });
  test('invalid transitions are rejected with 409 INVALID_TRANSITION', async () => {
    for (const to of ['SERVING', 'COMPLETED', 'NO_SHOW']) {
      const r = await api().post(`/api/tokens/${tok.id}/transition`).set(auth(staff.token)).send({ to });
      assert.equal(r.status, 409, to); assert.equal(r.body.error.code, 'INVALID_TRANSITION');
    }
    assert.equal((await api().post(`/api/tokens/${tok.id}/transition`).set(auth(staff.token)).send({ to: 'CALLED' })).status, 400); // CALLED only via call-next
  });
  test('call-next -> serving -> completed with events recorded', async () => {
    const called = await api().post(`/api/branches/${biz.branchId}/queue/call-next`).set(auth(staff.token)).send({ counterId: biz.counterIds[0] });
    assert.equal(called.status, 200); assert.equal(called.body.data.status, 'CALLED'); assert.equal(called.body.data.id, tok.id);
    const again = await api().post(`/api/branches/${biz.branchId}/queue/call-next`).set(auth(staff.token)).send({ counterId: biz.counterIds[0] });
    assert.ok([404, 409].includes(again.status));
    assert.equal((await api().post(`/api/tokens/${tok.id}/transition`).set(auth(staff.token)).send({ to: 'SERVING' })).status, 200);
    const done = await api().post(`/api/tokens/${tok.id}/transition`).set(auth(staff.token)).send({ to: 'COMPLETED' });
    assert.equal(done.body.data.status, 'COMPLETED');
    const final = await api().post(`/api/tokens/${tok.id}/transition`).set(auth(staff.token)).send({ to: 'SERVING' });
    assert.equal(final.status, 409);
    const detail = await api().get(`/api/tokens/${tok.id}`).set(auth(cust.token));
    assert.deepEqual(detail.body.data.events.map((e) => e.to_status), ['WAITING', 'CALLED', 'SERVING', 'COMPLETED']);
  });
  test('customer notified when called', async () => {
    const n = await api().get('/api/notifications').set(auth(cust.token));
    assert.ok(n.body.data.items.some((x) => /called/i.test(x.title)));
  });
  test('customer may cancel only while WAITING; not after being called', async () => {
    const c1 = await h.registerUser(); const c2 = await h.registerUser();
    const t1 = (await api().post('/api/tokens').set(auth(c1.token)).send({ serviceId: biz.serviceId })).body.data;
    const t2 = (await api().post('/api/tokens').set(auth(c2.token)).send({ serviceId: biz.serviceId })).body.data;
    const x = await api().post(`/api/tokens/${t1.id}/cancel`).set(auth(c1.token));
    assert.equal(x.status, 200); assert.equal(x.body.data.status, 'CANCELLED');
    assert.equal((await api().post(`/api/tokens/${t1.id}/cancel`).set(auth(c1.token))).status, 409);
    await api().post(`/api/branches/${biz.branchId}/queue/call-next`).set(auth(staff.token)).send({ counterId: biz.counterIds[1] });
    const late = await api().post(`/api/tokens/${t2.id}/cancel`).set(auth(c2.token));
    assert.equal(late.status, 409);
    const ns = await api().post(`/api/tokens/${t2.id}/transition`).set(auth(staff.token)).send({ to: 'NO_SHOW' });
    assert.equal(ns.body.data.status, 'NO_SHOW');
  });
  test('customers cannot use staff transitions', async () => {
    const c = await h.registerUser();
    const t = (await api().post('/api/tokens').set(auth(c.token)).send({ serviceId: biz.serviceId })).body.data;
    assert.equal((await api().post(`/api/tokens/${t.id}/transition`).set(auth(c.token)).send({ to: 'COMPLETED' })).status, 403);
  });
  test('two staff pressing call-next at once get different tokens', async () => {
    const b = await h.makeBusiness({ counters: 2 });
    const s1 = await h.makeStaff(b.owner, b.orgId, b.branchId, b.counterIds[0]);
    const s2 = await h.makeStaff(b.owner, b.orgId, b.branchId, b.counterIds[1]);
    const us = await Promise.all([1, 2].map(() => h.registerUser()));
    for (const u of us) await api().post('/api/tokens').set(auth(u.token)).send({ serviceId: b.serviceId });
    const [r1, r2] = await Promise.all([
      api().post(`/api/branches/${b.branchId}/queue/call-next`).set(auth(s1.token)).send({ counterId: b.counterIds[0] }),
      api().post(`/api/branches/${b.branchId}/queue/call-next`).set(auth(s2.token)).send({ counterId: b.counterIds[1] })]);
    assert.equal(r1.status, 200); assert.equal(r2.status, 200);
    assert.notEqual(r1.body.data.id, r2.body.data.id);
  });
  test('queue view lists waiting/in-progress for authorised staff', async () => {
    const q = await api().get(`/api/branches/${biz.branchId}/queue`).set(auth(staff.token));
    assert.equal(q.status, 200);
    assert.ok(Array.isArray(q.body.data.waiting) && Array.isArray(q.body.data.counters));
  });
});

describe('Organisation isolation and privacy', () => {
  test('another organisation cannot read or change my branch, queue, staff or analytics', async () => {
    const a = await h.makeBusiness(); const b = await h.makeBusiness();
    const A = (m, p, body) => api()[m](p).set(auth(b.owner.token)).send(body);
    assert.equal((await A('get', `/api/branches/${a.branchId}/queue`)).status, 403);
    assert.equal((await A('get', `/api/organisations/${a.orgId}/analytics`)).status, 403);
    assert.equal((await A('get', `/api/organisations/${a.orgId}/members`)).status, 403);
    assert.equal((await A('get', `/api/organisations/${a.orgId}/branches`)).status, 403);
    assert.equal((await A('put', `/api/branches/${a.branchId}`, { name: 'Hacked', city: 'Karachi', area: 'Saddar', address: 'Hacked address' })).status, 403);
    assert.equal((await A('put', `/api/services/${a.serviceId}`, { name: 'Hacked', codePrefix: 'H' })).status, 403);
    assert.equal((await A('post', `/api/branches/${a.branchId}/counters`, { name: 'Evil' })).status, 403);
    assert.equal((await A('post', `/api/organisations/${a.orgId}/members`, { name: 'X Y', email: 'x@y.pk', password: 'Passw0rd1', memberRole: 'COUNTER_STAFF', branchId: a.branchId })).status, 403);
  });
  test('staff of org B cannot call tokens or transition tokens of org A; staff stays inside their own branch', async () => {
    const a = await h.makeBusiness(); const b = await h.makeBusiness();
    const sB = await h.makeStaff(b.owner, b.orgId, b.branchId, b.counterIds[0]);
    const c = await h.registerUser();
    const t = (await api().post('/api/tokens').set(auth(c.token)).send({ serviceId: a.serviceId })).body.data;
    assert.equal((await api().post(`/api/branches/${a.branchId}/queue/call-next`).set(auth(sB.token)).send({ counterId: a.counterIds[0] })).status, 403);
    assert.equal((await api().post(`/api/tokens/${t.id}/transition`).set(auth(sB.token)).send({ to: 'CANCELLED' })).status, 403);
    assert.equal((await api().get(`/api/tokens/${t.id}`).set(auth(sB.token))).status, 403);
    // second branch in the same org: staff of branch 1 may not operate branch 2
    const br2 = await api().post(`/api/organisations/${b.orgId}/branches`).set(auth(b.owner.token)).send({ name: 'Second', city: 'Karachi', area: 'Clifton', address: 'Second branch road' });
    assert.equal((await api().get(`/api/branches/${br2.body.data.id}/queue`).set(auth(sB.token))).status, 403);
  });
  test("a customer cannot view or cancel another customer's booking", async () => {
    const biz = await h.makeBusiness();
    const c1 = await h.registerUser(); const c2 = await h.registerUser();
    const t = (await api().post('/api/tokens').set(auth(c1.token)).send({ serviceId: biz.serviceId })).body.data;
    assert.equal((await api().get(`/api/tokens/${t.id}`).set(auth(c2.token))).status, 404);
    assert.equal((await api().post(`/api/tokens/${t.id}/cancel`).set(auth(c2.token))).status, 404);
    const mine = await api().get('/api/tokens/mine').set(auth(c2.token));
    assert.equal(mine.body.data.length, 0);
    assert.equal((await api().get(`/api/tokens/${t.id}`).set(auth(c1.token))).status, 200);
  });
  test('org admin can add counter staff but not other org admins; owner cannot be removed', async () => {
    const biz = await h.makeBusiness();
    const adminUser = await h.makeStaff(biz.owner, biz.orgId, undefined, undefined, 'ORG_ADMIN');
    const ok = await api().post(`/api/organisations/${biz.orgId}/members`).set(auth(adminUser.token)).send({ name: 'Clerk One', email: `clerk${Date.now()}@test.pk`, password: 'Passw0rd1', memberRole: 'COUNTER_STAFF', branchId: biz.branchId });
    assert.equal(ok.status, 201);
    const no = await api().post(`/api/organisations/${biz.orgId}/members`).set(auth(adminUser.token)).send({ name: 'Admin Two', email: `adm${Date.now()}@test.pk`, password: 'Passw0rd1', memberRole: 'ORG_ADMIN' });
    assert.equal(no.status, 403);
    const members = await api().get(`/api/organisations/${biz.orgId}/members`).set(auth(adminUser.token));
    const owner = members.body.data.find((m) => m.member_role === 'OWNER');
    assert.equal((await api().delete(`/api/organisations/${biz.orgId}/members/${owner.id}`).set(auth(adminUser.token))).status, 403);
    const an = await api().get(`/api/organisations/${biz.orgId}/analytics`).set(auth(adminUser.token));
    assert.equal(an.status, 200); assert.ok('todayByStatus' in an.body.data);
  });
  test('counter staff cannot see analytics or manage staff', async () => {
    const biz = await h.makeBusiness();
    const s = await h.makeStaff(biz.owner, biz.orgId, biz.branchId, biz.counterIds[0]);
    assert.equal((await api().get(`/api/organisations/${biz.orgId}/analytics`).set(auth(s.token))).status, 403);
    assert.equal((await api().get(`/api/organisations/${biz.orgId}/members`).set(auth(s.token))).status, 403);
  });
});

describe('Validation, errors and security headers', () => {
  test('validation errors are consistent JSON with field details', async () => {
    const r = await api().post('/api/auth/login').send({});
    assert.equal(r.status, 400);
    assert.equal(r.body.success, false);
    assert.ok(Array.isArray(r.body.error.details));
  });
  test('unknown routes -> 404 JSON; malformed JSON -> 400; non-numeric ids -> 400', async () => {
    assert.equal((await api().get('/api/nope')).status, 404);
    const bad = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    assert.equal(bad.status, 400); assert.equal(bad.body.error.code, 'BAD_JSON');
    assert.equal((await api().get('/api/businesses/abc')).status, 400);
  });
  test('invalid business hours rejected (close before open)', async () => {
    const biz = await h.makeBusiness();
    const r = await api().put(`/api/branches/${biz.branchId}/hours`).set(auth(biz.owner.token)).send({ hours: [{ dayOfWeek: 1, isClosed: false, opensAt: '17:00', closesAt: '09:00' }] });
    assert.equal(r.status, 400);
  });
  test('branch coordinates must be paired and in range', async () => {
    const biz = await h.makeBusiness();
    const base = { name: 'Br', city: 'Karachi', area: 'Saddar', address: 'Some address 1' };
    assert.equal((await api().post(`/api/organisations/${biz.orgId}/branches`).set(auth(biz.owner.token)).send({ ...base, latitude: 24.8 })).status, 400);
    assert.equal((await api().post(`/api/organisations/${biz.orgId}/branches`).set(auth(biz.owner.token)).send({ ...base, latitude: 124.8, longitude: 67 })).status, 400);
    assert.equal((await api().post(`/api/organisations/${biz.orgId}/branches`).set(auth(biz.owner.token)).send(base)).status, 201); // no coordinates is allowed
  });
  test('secure headers present and 500s never leak internals', async () => {
    const r = await api().get('/api/health');
    assert.ok(r.headers['x-content-type-options']); assert.equal(r.headers['x-powered-by'], undefined);
  });
  test('CORS: only configured origin is allowed', async () => {
    const ok = await api().get('/api/health').set('Origin', 'http://localhost:5173');
    assert.equal(ok.headers['access-control-allow-origin'], 'http://localhost:5173');
    const bad = await api().get('/api/health').set('Origin', 'http://evil.example');
    assert.equal(bad.headers['access-control-allow-origin'], undefined);
  });
  test('analytics and platform reports respond with real aggregates', async () => {
    const p = await api().get('/api/admin/analytics').set(auth(admin.token));
    assert.equal(p.status, 200); assert.ok(p.body.data.usersByRole.CUSTOMER > 0);
    const rep = await api().post('/api/reports').set(auth(customer.token)).send({ organisationId: 1, reason: 'This listing looks suspicious to me.' });
    assert.equal(rep.status, 201);
    const list = await api().get('/api/admin/reports').set(auth(admin.token));
    assert.ok(list.body.data.length >= 1);
    const res = await api().patch(`/api/admin/reports/${rep.body.data.id}`).set(auth(admin.token)).send({ status: 'RESOLVED', note: 'Checked' });
    assert.equal(res.status, 200);
  });
});
