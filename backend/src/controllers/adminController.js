const h = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const admin = require('../services/adminService');
const analytics = require('../services/analyticsService');

const num = (v) => (v === undefined ? undefined : Number(v));
exports.orgs = h(async (req, res) => ok(res, await admin.listOrganisations({ status: req.query.status, q: req.query.q, page: num(req.query.page) || 1 })));
exports.orgDetail = h(async (req, res) => ok(res, await admin.organisationDetail(req.params.id)));
exports.review = h(async (req, res) => ok(res, await admin.reviewOrganisation(req.user, req.params.id, req.body, req.ip)));
exports.orgActive = h(async (req, res) => { await admin.setOrganisationActive(req.user, req.params.id, !!req.body.isActive, req.ip); ok(res, { message: 'Updated' }); });
exports.users = h(async (req, res) => ok(res, await admin.listUsers({ role: req.query.role, q: req.query.q, page: num(req.query.page) || 1 })));
exports.userStatus = h(async (req, res) => { await admin.setUserStatus(req.user, req.params.id, req.body.status, req.ip); ok(res, { message: 'Updated' }); });
exports.audit = h(async (req, res) => ok(res, await admin.auditLogs({ action: req.query.action, orgId: num(req.query.orgId), page: num(req.query.page) || 1 })));
exports.analytics = h(async (_req, res) => ok(res, await analytics.platformAnalytics()));
exports.reports = h(async (req, res) => ok(res, await admin.listReports(req.query.status)));
exports.resolveReport = h(async (req, res) => { await admin.resolveReport(req.user, req.params.id, req.body, req.ip); ok(res, { message: 'Report updated' }); });
exports.createReport = h(async (req, res) => ok(res, await admin.createReport(req.user, req.body), 201));
