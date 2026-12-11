const h = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const auth = require('../services/authService');
const notifications = require('../services/notificationService');

exports.register = h(async (req, res) => ok(res, await auth.register(req.body, req.ip), 201));
exports.login = h(async (req, res) => ok(res, await auth.login(req.body, req.ip)));
exports.me = h(async (req, res) => ok(res, auth.publicUser(req.user)));
exports.updateProfile = h(async (req, res) => ok(res, await auth.updateProfile(req.user.id, req.body)));
exports.changePassword = h(async (req, res) => { await auth.changePassword(req.user.id, req.body, req.ip); ok(res, { message: 'Password updated' }); });
exports.forgot = h(async (req, res) => ok(res, await auth.forgotPassword(req.body, req.ip)));
exports.reset = h(async (req, res) => { await auth.resetPassword(req.body, req.ip); ok(res, { message: 'Password has been reset. You can now log in.' }); });
exports.notifications = h(async (req, res) => ok(res, await notifications.list(req.user.id)));
exports.readNotification = h(async (req, res) => { await notifications.markRead(req.user.id, req.params.id); ok(res, { message: 'Marked as read' }); });
exports.readAllNotifications = h(async (req, res) => { await notifications.markAllRead(req.user.id); ok(res, { message: 'All notifications marked as read' }); });
