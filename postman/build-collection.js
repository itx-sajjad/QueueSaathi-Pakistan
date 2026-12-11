// Generates QueueSaathi.postman_collection.json from one spec, and (with --run) executes the
// same requests against a running API to prove the examples work.
//   node postman/build-collection.js          -> writes the collection
//   node postman/build-collection.js --run    -> also runs every request against BASE_URL (default http://localhost:5000/api)
const fs = require('fs');
const path = require('path');

const ALLDAY = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dayOfWeek: d, isClosed: false, opensAt: '00:00', closesAt: '23:59:59' }));
const A = (t) => ({ auth: t });
// each item: [name, method, path, { auth, body, expect, save:{var:'data.path'}, desc }]
const SPEC = [
  ['0. Health & Auth', [
    ['Health check', 'GET', '/health', { expect: 200 }],
    ['Register customer', 'POST', '/auth/register', { body: { name: 'Postman Customer', email: 'pm{{$timestamp}}@example.com', phone: '0300-1234567', password: 'Passw0rd1', role: 'CUSTOMER' }, expect: 201, save: { newCustomerToken: 'data.token' } }],
    ['Login - customer (demo)', 'POST', '/auth/login', { body: { email: 'customer@demo.queuesaathi.pk', password: 'Demo@12345' }, expect: 200, save: { customerToken: 'data.token' } }],
    ['Login - business owner (demo)', 'POST', '/auth/login', { body: { email: 'owner@demo.queuesaathi.pk', password: 'Demo@12345' }, expect: 200, save: { ownerToken: 'data.token' } }],
    ['Login - org admin (demo)', 'POST', '/auth/login', { body: { email: 'orgadmin@demo.queuesaathi.pk', password: 'Demo@12345' }, expect: 200, save: { orgAdminToken: 'data.token' } }],
    ['Login - counter staff (demo)', 'POST', '/auth/login', { body: { email: 'staff@demo.queuesaathi.pk', password: 'Demo@12345' }, expect: 200, save: { staffToken: 'data.token' } }],
    ['Login - platform admin (demo)', 'POST', '/auth/login', { body: { email: 'admin@demo.queuesaathi.pk', password: 'Demo@12345' }, expect: 200, save: { adminToken: 'data.token' } }],
    ['Login - wrong password (expect 401)', 'POST', '/auth/login', { body: { email: 'customer@demo.queuesaathi.pk', password: 'nope12345' }, expect: 401 }],
    ['Current user', 'GET', '/auth/me', { auth: 'customerToken', expect: 200 }],
    ['Update profile', 'PUT', '/users/me', { auth: 'newCustomerToken', body: { name: 'Postman Customer', phone: '0300-7654321' }, expect: 200 }],
    ['Forgot password', 'POST', '/auth/forgot-password', { body: { email: 'customer@demo.queuesaathi.pk' }, expect: 200 }],
  ]],
  ['1. Public discovery', [
    ['Categories', 'GET', '/categories', { expect: 200 }],
    ['Areas (manual city/area)', 'GET', '/areas', { expect: 200 }],
    ['Nearby search - GPS (Saddar)', 'GET', '/search/businesses?lat=24.8607&lng=67.0011&radiusKm=10', { expect: 200 }],
    ['Nearby search - chosen area + category', 'GET', '/search/businesses?areaId=4&radiusKm=5&category=clinic', { expect: 200 }],
    ['Nearby search - invalid latitude (expect 400)', 'GET', '/search/businesses?lat=95&lng=67', { expect: 400 }],
    ['Business public profile', 'GET', '/businesses/1', { expect: 200 }],
    ['Service availability', 'GET', '/services/1/availability', { expect: 200 }],
  ]],
  ['2. Business owner / org admin', [
    ['My businesses', 'GET', '/organisations/mine', { auth: 'ownerToken', expect: 200 }],
    ['Business details', 'GET', '/organisations/1', { auth: 'ownerToken', expect: 200 }],
    ['Branches', 'GET', '/organisations/1/branches', { auth: 'ownerToken', expect: 200 }],
    ['Set opening hours (open all day for demo)', 'PUT', '/branches/1/hours', { auth: 'ownerToken', body: { hours: ALLDAY }, expect: 200 }],
    ['Services of a branch', 'GET', '/branches/1/services', { auth: 'ownerToken', expect: 200 }],
    ['Counters of a branch', 'GET', '/branches/1/counters', { auth: 'ownerToken', expect: 200 }],
    ['Staff list (org admin)', 'GET', '/organisations/1/members', { auth: 'orgAdminToken', expect: 200 }],
    ['Analytics (org admin)', 'GET', '/organisations/1/analytics', { auth: 'orgAdminToken', expect: 200 }],
    ['Cross-org access attempt (expect 403)', 'GET', '/organisations/2/analytics', { auth: 'ownerToken', expect: 403 }],
  ]],
  ['3. Customer: book & track', [
    ['Book token', 'POST', '/tokens', { auth: 'customerToken', body: { serviceId: 1 }, expect: 201, save: { tokenId: 'data.id' } }],
    ['Book again same service (expect 409)', 'POST', '/tokens', { auth: 'customerToken', body: { serviceId: 1 }, expect: 409 }],
    ['Book walk-in-only service (expect 422)', 'POST', '/tokens', { auth: 'customerToken', body: { serviceId: 7 }, expect: 422 }],
    ['My active tokens', 'GET', '/tokens/mine?scope=active', { auth: 'customerToken', expect: 200 }],
    ['Token details + events', 'GET', '/tokens/{{tokenId}}', { auth: 'customerToken', expect: 200 }],
    ['Another customer reads my token (expect 404)', 'GET', '/tokens/{{tokenId}}', { auth: 'newCustomerToken', expect: 404 }],
    ['Second customer books & cancels', 'POST', '/tokens', { auth: 'newCustomerToken', body: { serviceId: 2 }, expect: 201, save: { tokenId2: 'data.id' } }],
    ['Cancel own waiting token', 'POST', '/tokens/{{tokenId2}}/cancel', { auth: 'newCustomerToken', expect: 200 }],
    ['Notifications', 'GET', '/notifications', { auth: 'customerToken', expect: 200 }],
  ]],
  ['4. Counter staff: queue', [
    ['Branch queue', 'GET', '/branches/1/queue', { auth: 'staffToken', expect: 200 }],
    ['Call next token', 'POST', '/branches/1/queue/call-next', { auth: 'staffToken', body: { counterId: 1 }, expect: 200 }],
    ['Invalid transition CALLED -> COMPLETED (expect 409)', 'POST', '/tokens/{{tokenId}}/transition', { auth: 'staffToken', body: { to: 'COMPLETED' }, expect: 409 }],
    ['Start serving', 'POST', '/tokens/{{tokenId}}/transition', { auth: 'staffToken', body: { to: 'SERVING' }, expect: 200 }],
    ['Complete', 'POST', '/tokens/{{tokenId}}/transition', { auth: 'staffToken', body: { to: 'COMPLETED' }, expect: 200 }],
    ['Staff of branch 1 cannot open branch 3 queue (expect 403)', 'GET', '/branches/3/queue', { auth: 'staffToken', expect: 403 }],
  ]],
  ['5. Platform admin', [
    ['Pending businesses', 'GET', '/admin/organisations?status=PENDING', { auth: 'adminToken', expect: 200 }],
    ['Business detail', 'GET', '/admin/organisations/5', { auth: 'adminToken', expect: 200 }],
    ['Reject without reason (expect 400)', 'POST', '/admin/organisations/5/review', { auth: 'adminToken', body: { decision: 'REJECT' }, expect: 400 }],
    ['Approve business', 'POST', '/admin/organisations/5/review', { auth: 'adminToken', body: { decision: 'APPROVE' }, expect: 200 }],
    ['Users', 'GET', '/admin/users?role=CUSTOMER', { auth: 'adminToken', expect: 200 }],
    ['Audit logs', 'GET', '/admin/audit-logs?action=ORG_APPROVED', { auth: 'adminToken', expect: 200 }],
    ['Platform analytics', 'GET', '/admin/analytics', { auth: 'adminToken', expect: 200 }],
    ['Customer calls admin API (expect 403)', 'GET', '/admin/users', { auth: 'customerToken', expect: 403 }],
  ]],
];

const jsPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function toPostman() {
  const item = SPEC.map(([folder, reqs]) => ({
    name: folder,
    item: reqs.map(([name, method, p, o]) => {
      const events = [];
      const lines = [`pm.test("status is ${o.expect}", function () { pm.response.to.have.status(${o.expect}); });`];
      Object.entries(o.save || {}).forEach(([v, jp]) => lines.push(`pm.collectionVariables.set("${v}", pm.response.json().${jp});`));
      events.push({ listen: 'test', script: { type: 'text/javascript', exec: lines } });
      const url = `{{baseUrl}}${p}`;
      return {
        name, event: events,
        request: {
          method,
          header: [...(o.body ? [{ key: 'Content-Type', value: 'application/json' }] : []), ...(o.auth ? [{ key: 'Authorization', value: `Bearer {{${o.auth}}}` }] : [])],
          ...(o.body ? { body: { mode: 'raw', raw: JSON.stringify(o.body, null, 2), options: { raw: { language: 'json' } } } } : {}),
          url: { raw: url, host: ['{{baseUrl}}'], path: p.split('?')[0].split('/').filter(Boolean), query: (p.split('?')[1] || '').split('&').filter(Boolean).map((q) => ({ key: q.split('=')[0], value: q.split('=')[1] })) },
        },
      };
    }),
  }));
  return {
    info: { name: 'QueueSaathi Pakistan API', description: 'Run the folders in order (0 -> 5). Demo password for all seeded accounts: Demo@12345. Tokens are saved to collection variables automatically.', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
    variable: [{ key: 'baseUrl', value: 'http://localhost:5000/api' }],
    item,
  };
}

fs.writeFileSync(path.join(__dirname, 'QueueSaathi.postman_collection.json'), JSON.stringify(toPostman(), null, 2));
console.log('Collection written:', SPEC.reduce((n, [, r]) => n + r.length, 0), 'requests');

if (process.argv.includes('--run')) {
  (async () => {
    const base = process.env.BASE_URL || 'http://localhost:5000/api';
    const vars = {}; let pass = 0; let fail = 0;
    const sub = (s) => s.replace(/\{\{(\$timestamp|\w+)\}\}/g, (_, k) => (k === '$timestamp' ? Date.now() : vars[k] ?? ''));
    for (const [folder, reqs] of SPEC) {
      for (const [name, method, p, o] of reqs) {
        const res = await fetch(base + sub(p), { method, headers: { ...(o.body ? { 'Content-Type': 'application/json' } : {}), ...(o.auth ? { Authorization: `Bearer ${vars[o.auth]}` } : {}) }, body: o.body ? sub(JSON.stringify(o.body)) : undefined });
        const json = await res.json().catch(() => ({}));
        Object.entries(o.save || {}).forEach(([v, jp]) => { vars[v] = jsPath(json, jp); });
        const ok = res.status === o.expect; ok ? pass++ : fail++;
        console.log(`${ok ? 'PASS' : 'FAIL'} [${folder.split('.')[0]}] ${name} -> ${res.status}${ok ? '' : ` (expected ${o.expect}) ${JSON.stringify(json.error || '')}`}`);
      }
    }
    console.log(`\n${pass}/${pass + fail} requests returned the expected status`);
    process.exit(fail ? 1 : 0);
  })();
}
