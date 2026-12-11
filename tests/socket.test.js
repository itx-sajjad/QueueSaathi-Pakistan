const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const h = require('./helpers');
const { api, auth } = h;

let server, url, io;
const clients = [];
const connect = (token) => new Promise((resolve, reject) => {
  const { io: ioc } = h.B('socket.io-client');
  const s = ioc(url, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true });
  clients.push(s);
  s.on('connect', () => resolve(s)); s.on('connect_error', (e) => reject(e));
});
const subscribe = (s, id) => new Promise((r) => s.emit('branch:subscribe', id, r));
const waitFor = (s, ev, ms = 3000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error(`timeout waiting for ${ev}`)), ms); s.once(ev, (p) => { clearTimeout(t); res(p); }); });

before(async () => {
  await h.boot();
  const { init } = require('../backend/src/sockets');
  server = http.createServer(require('../backend/src/app'));
  io = init(server);
  await new Promise((r) => server.listen(0, r));
  url = `http://localhost:${server.address().port}`;
});
after(async () => { clients.forEach((c) => c.close()); io.close(); await new Promise((r) => server.close(r)); await h.close(); });

describe('Socket.IO authentication and room access', () => {
  test('connection without or with a bad token is refused', async () => {
    await assert.rejects(connect(''), /Unauthorized/);
    await assert.rejects(connect('not-a-jwt'), /Unauthorized/);
  });
  test('customers cannot join branch rooms; unrelated staff cannot either; own-branch staff can', async () => {
    const a = await h.makeBusiness(); const b = await h.makeBusiness();
    const cust = await h.registerUser();
    const sA = await h.makeStaff(a.owner, a.orgId, a.branchId, a.counterIds[0]);
    const sB = await h.makeStaff(b.owner, b.orgId, b.branchId, b.counterIds[0]);
    const cs = await connect(cust.token);
    assert.equal((await subscribe(cs, a.branchId)).ok, false);
    const bs = await connect(sB.token);
    assert.equal((await subscribe(bs, a.branchId)).ok, false);
    assert.equal((await subscribe(bs, 'drop table')).ok, false);
    const as = await connect(sA.token);
    assert.equal((await subscribe(as, a.branchId)).ok, true);
    const ad = await connect((await h.login('admin@demo.queuesaathi.pk')).token);
    assert.equal((await subscribe(ad, a.branchId)).ok, true);
  });
  test('live updates: staff room hears new/called tokens; the customer hears only their own token update', async () => {
    const a = await h.makeBusiness();
    const staff = await h.makeStaff(a.owner, a.orgId, a.branchId, a.counterIds[0]);
    const c1 = await h.registerUser(); const c2 = await h.registerUser();
    const sock = await connect(staff.token); await subscribe(sock, a.branchId);
    const s1 = await connect(c1.token); const s2 = await connect(c2.token);
    let leaked = false; s2.on('token:updated', () => { leaked = true; });

    const created = waitFor(sock, 'queue:updated');
    const mine = waitFor(s1, 'token:updated');
    await api().post('/api/tokens').set(auth(c1.token)).send({ serviceId: a.serviceId });
    assert.equal((await created).event, 'created');
    assert.equal((await mine).status, 'WAITING');

    const called = waitFor(s1, 'token:updated');
    const staffEvt = waitFor(sock, 'queue:updated');
    await api().post(`/api/branches/${a.branchId}/queue/call-next`).set(auth(staff.token)).send({ counterId: a.counterIds[0] });
    assert.equal((await called).status, 'CALLED');
    assert.equal((await staffEvt).status, 'CALLED');
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(leaked, false);
  });
});
