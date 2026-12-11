const { z } = require('zod');

const password = z.string().min(8, 'Password must be at least 8 characters').max(72)
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Password must contain a letter and a number');
const email = z.string().trim().toLowerCase().email('Enter a valid email').max(150);
const phone = z.string().trim().regex(/^[0-9+\-\s()]{7,20}$/, 'Enter a valid phone number');
const optPhone = phone.optional().or(z.literal('').transform(() => undefined));
const id = z.coerce.number().int().positive();
const bool = z.union([z.boolean(), z.literal(0), z.literal(1)]).transform(Boolean);
const lat = z.coerce.number().min(-90).max(90);
const lng = z.coerce.number().min(-180).max(180);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Use HH:MM (24-hour)');

const register = z.object({
  name: z.string().trim().min(2).max(100), email, phone: optPhone, password,
  role: z.enum(['CUSTOMER', 'BUSINESS_OWNER']).default('CUSTOMER'),
});
const login = z.object({ email, password: z.string().min(1).max(72) });
const updateProfile = z.object({ name: z.string().trim().min(2).max(100), phone: optPhone });
const changePassword = z.object({ currentPassword: z.string().min(1), newPassword: password });
const forgot = z.object({ email });
const reset = z.object({ token: z.string().min(20).max(200), newPassword: password });

const organisation = z.object({
  name: z.string().trim().min(2).max(150), categoryId: id,
  description: z.string().trim().max(2000).optional(), phone: optPhone,
  email: z.string().trim().toLowerCase().email().optional().or(z.literal('').transform(() => undefined)),
  website: z.string().trim().url().max(200).optional().or(z.literal('').transform(() => undefined)),
  isGovernment: bool.default(false),
});
const document = z.object({ docType: z.string().trim().min(2).max(60), title: z.string().trim().min(2).max(150), reference: z.string().trim().max(300).optional() });

const branch = z.object({
  name: z.string().trim().min(2).max(120), city: z.string().trim().min(2).max(60), area: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(250), phone: optPhone,
  latitude: lat.nullable().optional(), longitude: lng.nullable().optional(),
  onlineBookingEnabled: bool.default(true), isActive: bool.default(true),
}).refine((b) => (b.latitude == null) === (b.longitude == null), { message: 'Provide both latitude and longitude, or neither', path: ['latitude'] });

const hours = z.object({
  hours: z.array(z.object({
    dayOfWeek: z.coerce.number().int().min(0).max(6), isClosed: bool.default(false),
    opensAt: hhmm.nullable().optional(), closesAt: hhmm.nullable().optional(),
  })).min(1).max(7),
}).superRefine((v, ctx) => {
  const seen = new Set();
  v.hours.forEach((h, i) => {
    if (seen.has(h.dayOfWeek)) ctx.addIssue({ code: 'custom', message: 'Duplicate day', path: ['hours', i, 'dayOfWeek'] });
    seen.add(h.dayOfWeek);
    if (!h.isClosed) {
      if (!h.opensAt || !h.closesAt) ctx.addIssue({ code: 'custom', message: 'Opening and closing time required', path: ['hours', i, 'opensAt'] });
      else if (h.opensAt >= h.closesAt) ctx.addIssue({ code: 'custom', message: 'Closing time must be after opening time', path: ['hours', i, 'closesAt'] });
    }
  });
});

const service = z.object({
  name: z.string().trim().min(2).max(120), description: z.string().trim().max(500).optional(),
  codePrefix: z.string().trim().toUpperCase().regex(/^[A-Z]{1,4}$/, '1-4 letters').default('T'),
  avgServiceMinutes: z.coerce.number().int().min(1).max(600).nullable().optional(),
  maxTokensPerDay: z.coerce.number().int().min(1).max(2000).default(100),
  onlineBookingEnabled: bool.default(true), isActive: bool.default(true),
});
const counter = z.object({ name: z.string().trim().min(1).max(60), isActive: bool.default(true) });

const member = z.object({
  name: z.string().trim().min(2).max(100), email, phone: optPhone, password,
  memberRole: z.enum(['ORG_ADMIN', 'COUNTER_STAFF']),
  branchId: id.optional(), counterId: id.optional(),
});
const memberUpdate = z.object({ branchId: id.nullable().optional(), counterId: id.nullable().optional() });

const search = z.object({
  lat: lat.optional(), lng: lng.optional(), areaId: id.optional(),
  radiusKm: z.coerce.number().min(0.5).max(100).default(10),
  category: z.string().trim().max(60).optional(), city: z.string().trim().max(60).optional(),
  area: z.string().trim().max(80).optional(), q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(12),
}).refine((s) => (s.lat === undefined) === (s.lng === undefined), { message: 'Provide both lat and lng', path: ['lat'] });

const book = z.object({ serviceId: id });
const transition = z.object({ to: z.enum(['SERVING', 'COMPLETED', 'NO_SHOW', 'CANCELLED']), note: z.string().trim().max(300).optional() });
const callNext = z.object({ counterId: id, serviceId: id.optional() });
const review = z.object({ decision: z.enum(['APPROVE', 'REJECT']), reason: z.string().trim().max(500).optional() })
  .refine((r) => r.decision === 'APPROVE' || (r.reason && r.reason.length >= 5), { message: 'A reason is required when rejecting', path: ['reason'] });
const report = z.object({ organisationId: id, reason: z.string().trim().min(10).max(500) });
const reportResolve = z.object({ status: z.enum(['RESOLVED', 'DISMISSED']), note: z.string().trim().max(300).optional() });
const userStatus = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) });
const idParam = z.object({ id });

module.exports = { register, login, updateProfile, changePassword, forgot, reset, organisation, document, branch, hours, service, counter, member, memberUpdate, search, book, transition, callNext, review, report, reportResolve, userStatus, idParam };
