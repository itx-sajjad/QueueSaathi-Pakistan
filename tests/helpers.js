// Test environment: separate database (queuesaathi_test) rebuilt from schema.sql + seed.sql.
process.env.NODE_ENV = 'test';
process.env.DB_NAME = process.env.TEST_DB_NAME || 'queuesaathi_test';
const path = require('path');
const B = (m) => require(path.join(__dirname, '../backend/node_modules', m));
const { setup } = require('../database/setup.js');
const request = B('supertest');

let app; let pool;
async function boot() {
  await setup({ database: process.env.DB_NAME, seed: true });
  app = require('../backend/src/app');
  pool = require('../backend/src/config/db').pool;
  return { app, pool };
}
const api = () => request(app);
const auth = (t) => ({ Authorization: `Bearer ${t}` });
let n = 0;
async function login(email, password = 'Demo@12345') {
  const r = await api().post('/api/auth/login').send({ email, password });
  if (r.status !== 200) throw new Error(`login failed for ${email}: ${r.status}`);
  return { token: r.body.data.token, user: r.body.data.user };
}
async function registerUser(role = 'CUSTOMER', tag = 'u') {
  n += 1;
  const email = `${tag}${Date.now()}${n}@test.pk`;
  const r = await api().post('/api/auth/register').send({ name: `Test ${tag} ${n}`, email, password: 'Passw0rd1', role });
  if (r.status !== 201) throw new Error(`register failed ${r.status} ${JSON.stringify(r.body)}`);
  return { token: r.body.data.token, user: r.body.data.user, email };
}
const ALL_DAY = Array.from({ length: 7 }, (_, d) => ({ dayOfWeek: d, isClosed: false, opensAt: '00:00', closesAt: '23:59:59' }));

/** Builds an approved business with one branch (open all day), one counter, one service. */
async function makeBusiness({ service = {}, branch = {}, hours = ALL_DAY, counters = 1, approve = true } = {}) {
  const owner = await registerUser('BUSINESS_OWNER', 'owner');
  const admin = await login('admin@demo.queuesaathi.pk');
  const o = await api().post('/api/organisations').set(auth(owner.token)).send({ name: `Test Biz ${Date.now()}${++n}`, categoryId: 1 });
  const orgId = o.body.data.id;
  if (approve) await api().post(`/api/admin/organisations/${orgId}/review`).set(auth(admin.token)).send({ decision: 'APPROVE' });
  const b = await api().post(`/api/organisations/${orgId}/branches`).set(auth(owner.token)).send({
    name: 'Main', city: 'Karachi', area: 'Saddar', address: '1 Test Road Saddar', latitude: 24.86, longitude: 67.0, ...branch });
  if (!approve) return { owner, orgId, admin };
  const branchId = b.body.data.id;
  await api().put(`/api/branches/${branchId}/hours`).set(auth(owner.token)).send({ hours });
  const counterIds = [];
  for (let i = 1; i <= counters; i++) {
    const c = await api().post(`/api/branches/${branchId}/counters`).set(auth(owner.token)).send({ name: `C${i}` });
    counterIds.push(c.body.data.id);
  }
  const s = await api().post(`/api/branches/${branchId}/services`).set(auth(owner.token)).send({ name: 'Test Service', codePrefix: 'TST', avgServiceMinutes: 5, maxTokensPerDay: 100, ...service });
  return { owner, admin, orgId, branchId, counterIds, serviceId: s.body.data.id };
}
async function makeStaff(owner, orgId, branchId, counterId, role = 'COUNTER_STAFF') {
  n += 1;
  const email = `staff${Date.now()}${n}@test.pk`;
  const r = await api().post(`/api/organisations/${orgId}/members`).set(auth(owner.token)).send({ name: 'Staff', email, password: 'Passw0rd1', memberRole: role, branchId, counterId });
  if (r.status !== 201) throw new Error(`staff create failed ${r.status} ${JSON.stringify(r.body)}`);
  return login(email, 'Passw0rd1');
}
const close = async () => { if (pool) await pool.end(); };
module.exports = { boot, api, auth, login, registerUser, makeBusiness, makeStaff, close, ALL_DAY, B, getPool: () => pool };
