const h = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const tokens = require('../services/tokenService');

exports.book = h(async (req, res) => ok(res, await tokens.bookToken(req.user, req.body.serviceId, req.ip), 201));
exports.mine = h(async (req, res) => ok(res, await tokens.listMine(req.user, req.query.scope === 'history' ? 'history' : 'active')));
exports.get = h(async (req, res) => ok(res, await tokens.getToken(req.user, req.params.id)));
exports.cancel = h(async (req, res) => ok(res, await tokens.cancel(req.user, req.params.id, req.ip)));
exports.transition = h(async (req, res) => ok(res, await tokens.transition(req.user, req.params.id, req.body.to, req.body.note, req.ip)));
exports.callNext = h(async (req, res) => ok(res, await tokens.callNext(req.user, req.params.branchId, req.body, req.ip)));
exports.queue = h(async (req, res) => ok(res, await tokens.getBranchQueue(req.user, req.params.branchId)));
