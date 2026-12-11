const router = require('express').Router();
const { z } = require('zod');
const v = require('../middleware/validate');
const S = require('../validators/schemas');
const { authenticate, requireRole } = require('../middleware/auth');
const { authLimiter, bookingLimiter } = require('../middleware/rateLimit');
const auth = require('../controllers/authController');
const biz = require('../controllers/businessController');
const pub = require('../controllers/publicController');
const tok = require('../controllers/tokenController');
const adm = require('../controllers/adminController');

// URL params: every :xId must be a positive integer
const idz = z.coerce.number().int().positive();
const params = (...names) => v(z.object(Object.fromEntries(names.map((n) => [n, idz]))), 'params');

router.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));

// ---- auth & profile ----
router.post('/auth/register', authLimiter, v(S.register), auth.register);
router.post('/auth/login', authLimiter, v(S.login), auth.login);
router.post('/auth/forgot-password', authLimiter, v(S.forgot), auth.forgot);
router.post('/auth/reset-password', authLimiter, v(S.reset), auth.reset);
router.get('/auth/me', authenticate, auth.me);
router.put('/users/me', authenticate, v(S.updateProfile), auth.updateProfile);
router.put('/users/me/password', authenticate, authLimiter, v(S.changePassword), auth.changePassword);
router.get('/notifications', authenticate, auth.notifications);
router.post('/notifications/read-all', authenticate, auth.readAllNotifications);
router.post('/notifications/:id/read', authenticate, params('id'), auth.readNotification);

// ---- public discovery ----
router.get('/categories', pub.categories);
router.get('/areas', pub.areas);
router.get('/search/businesses', v(S.search, 'query'), pub.search);
router.get('/businesses/:orgId', params('orgId'), pub.profile);
router.get('/services/:serviceId/availability', params('serviceId'), pub.availability);

// ---- customer tokens ----
router.post('/tokens', authenticate, requireRole('CUSTOMER'), bookingLimiter, v(S.book), tok.book);
router.get('/tokens/mine', authenticate, requireRole('CUSTOMER'), tok.mine);
router.get('/tokens/:id', authenticate, params('id'), tok.get);
router.post('/tokens/:id/cancel', authenticate, params('id'), tok.cancel);
router.post('/tokens/:id/transition', authenticate, requireRole('COUNTER_STAFF', 'ORG_ADMIN', 'BUSINESS_OWNER'), params('id'), v(S.transition), tok.transition);
router.post('/reports', authenticate, requireRole('CUSTOMER'), v(S.report), adm.createReport);

// ---- queue / counters (staff side) ----
router.get('/branches/:branchId/queue', authenticate, requireRole('COUNTER_STAFF', 'ORG_ADMIN', 'BUSINESS_OWNER', 'SUPER_ADMIN'), params('branchId'), tok.queue);
router.post('/branches/:branchId/queue/call-next', authenticate, requireRole('COUNTER_STAFF', 'ORG_ADMIN', 'BUSINESS_OWNER'), params('branchId'), v(S.callNext), tok.callNext);

// ---- business management ----
const bizRoles = requireRole('BUSINESS_OWNER', 'ORG_ADMIN', 'COUNTER_STAFF', 'SUPER_ADMIN');
router.post('/organisations', authenticate, requireRole('BUSINESS_OWNER'), v(S.organisation), biz.createOrg);
router.get('/organisations/mine', authenticate, bizRoles, biz.myOrgs);
router.get('/organisations/:orgId', authenticate, bizRoles, params('orgId'), biz.getOrg);
router.put('/organisations/:orgId', authenticate, requireRole('BUSINESS_OWNER'), params('orgId'), v(S.organisation), biz.updateOrg);
router.get('/organisations/:orgId/documents', authenticate, bizRoles, params('orgId'), biz.listDocs);
router.post('/organisations/:orgId/documents', authenticate, requireRole('BUSINESS_OWNER'), params('orgId'), v(S.document), biz.addDoc);
router.get('/organisations/:orgId/analytics', authenticate, bizRoles, params('orgId'), biz.analytics);
router.get('/organisations/:orgId/members', authenticate, bizRoles, params('orgId'), biz.listMembers);
router.post('/organisations/:orgId/members', authenticate, requireRole('BUSINESS_OWNER', 'ORG_ADMIN'), params('orgId'), v(S.member), biz.addMember);
router.patch('/organisations/:orgId/members/:memberId', authenticate, requireRole('BUSINESS_OWNER', 'ORG_ADMIN'), params('orgId', 'memberId'), v(S.memberUpdate), biz.updateMember);
router.delete('/organisations/:orgId/members/:memberId', authenticate, requireRole('BUSINESS_OWNER', 'ORG_ADMIN'), params('orgId', 'memberId'), biz.removeMember);
router.get('/organisations/:orgId/branches', authenticate, bizRoles, params('orgId'), biz.listBranches);
router.post('/organisations/:orgId/branches', authenticate, requireRole('BUSINESS_OWNER', 'ORG_ADMIN'), params('orgId'), v(S.branch), biz.createBranch);
router.put('/branches/:branchId', authenticate, requireRole('BUSINESS_OWNER', 'ORG_ADMIN'), params('branchId'), v(S.branch), biz.updateBranch);
router.get('/branches/:branchId/hours', authenticate, bizRoles, params('branchId'), biz.getHours);
router.put('/branches/:branchId/hours', authenticate, requireRole('BUSINESS_OWNER', 'ORG_ADMIN'), params('branchId'), v(S.hours), biz.setHours);
router.get('/branches/:branchId/services', authenticate, bizRoles, params('branchId'), biz.listServices);
router.post('/branches/:branchId/services', authenticate, requireRole('BUSINESS_OWNER', 'ORG_ADMIN'), params('branchId'), v(S.service), biz.createService);
router.put('/services/:serviceId', authenticate, requireRole('BUSINESS_OWNER', 'ORG_ADMIN'), params('serviceId'), v(S.service), biz.updateService);
router.get('/branches/:branchId/counters', authenticate, bizRoles, params('branchId'), biz.listCounters);
router.post('/branches/:branchId/counters', authenticate, requireRole('BUSINESS_OWNER', 'ORG_ADMIN'), params('branchId'), v(S.counter), biz.createCounter);
router.put('/counters/:counterId', authenticate, requireRole('BUSINESS_OWNER', 'ORG_ADMIN'), params('counterId'), v(S.counter), biz.updateCounter);

// ---- platform admin ----
const sa = [authenticate, requireRole('SUPER_ADMIN')];
router.get('/admin/organisations', ...sa, adm.orgs);
router.get('/admin/organisations/:id', ...sa, params('id'), adm.orgDetail);
router.post('/admin/organisations/:id/review', ...sa, params('id'), v(S.review), adm.review);
router.patch('/admin/organisations/:id/active', ...sa, params('id'), adm.orgActive);
router.get('/admin/users', ...sa, adm.users);
router.patch('/admin/users/:id/status', ...sa, params('id'), v(S.userStatus), adm.userStatus);
router.get('/admin/audit-logs', ...sa, adm.audit);
router.get('/admin/analytics', ...sa, adm.analytics);
router.get('/admin/reports', ...sa, adm.reports);
router.patch('/admin/reports/:id', ...sa, params('id'), v(S.reportResolve), adm.resolveReport);

module.exports = router;
