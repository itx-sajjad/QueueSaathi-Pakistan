const h = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const search = require('../services/searchService');
const tokens = require('../services/tokenService');

exports.categories = h(async (_req, res) => ok(res, await search.categories()));
exports.areas = h(async (_req, res) => ok(res, await search.areas()));
exports.search = h(async (req, res) => ok(res, await search.searchBusinesses(req.query)));
exports.profile = h(async (req, res) => ok(res, await search.publicProfile(req.params.orgId)));
exports.availability = h(async (req, res) => ok(res, await tokens.availability(req.params.serviceId)));
