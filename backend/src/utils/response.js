exports.ok = (res, data = null, status = 200, meta) => res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
