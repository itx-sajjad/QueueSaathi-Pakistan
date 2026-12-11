# QueueSaathi Pakistan - API reference

Base URL (development): `http://localhost:5000/api`
All bodies are JSON. Authentication: `Authorization: Bearer <JWT>` (obtained from `/auth/login` or `/auth/register`).

## Response format
```jsonc
// success
{ "success": true, "data": { ... }, "meta": { } }
// error
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Validation failed", "details": [{ "field": "email", "message": "Enter a valid email" }] } }
```

| HTTP | Meaning | Typical `error.code` |
|---|---|---|
| 400 | Invalid input | `VALIDATION_ERROR`, `BAD_JSON`, `WRONG_PASSWORD` |
| 401 | Missing/invalid/expired token or bad credentials | `UNAUTHORIZED` |
| 403 | Authenticated but not allowed (role, organisation, branch, suspended) | `FORBIDDEN` |
| 404 | Not found (also used so customers cannot discover other people's tokens) | `NOT_FOUND` |
| 409 | Conflict | `EMAIL_TAKEN`, `ALREADY_BOOKED`, `INVALID_TRANSITION`, `COUNTER_BUSY` |
| 422 | Request is valid but a business rule blocks it | `OUTSIDE_HOURS`, `CLOSED_TODAY`, `ONLINE_BOOKING_DISABLED`, `NO_ACTIVE_COUNTER`, `QUEUE_FULL`, `NOT_APPROVED` |
| 429 | Rate limit | `RATE_LIMITED` |
| 500 | Unexpected (no internals leaked) | `INTERNAL_ERROR` |

## Endpoints
Access column = who the **server** allows. "+ must belong to the business" means an `organisation_members` row is also required (organisation-level isolation); counter staff are additionally limited to their assigned branch.

| Method | Path | Access |
|---|---|---|
| GET | `/api/health` | Public |
| POST | `/api/auth/register` | Public · rate-limited |
| POST | `/api/auth/login` | Public · rate-limited |
| POST | `/api/auth/forgot-password` | Public · rate-limited |
| POST | `/api/auth/reset-password` | Public · rate-limited |
| GET | `/api/auth/me` | Any logged-in user (ownership checked in service) |
| PUT | `/api/users/me` | Any logged-in user (ownership checked in service) |
| PUT | `/api/users/me/password` | Any logged-in user (ownership checked in service) · rate-limited |
| GET | `/api/notifications` | Any logged-in user (ownership checked in service) |
| POST | `/api/notifications/read-all` | Any logged-in user (ownership checked in service) |
| POST | `/api/notifications/:id/read` | Any logged-in user (ownership checked in service) |
| GET | `/api/categories` | Public |
| GET | `/api/areas` | Public |
| GET | `/api/search/businesses` | Public |
| GET | `/api/businesses/:orgId` | Public |
| GET | `/api/services/:serviceId/availability` | Public |
| POST | `/api/tokens` | CUSTOMER · rate-limited |
| GET | `/api/tokens/mine` | CUSTOMER |
| GET | `/api/tokens/:id` | Any logged-in user (ownership checked in service) |
| POST | `/api/tokens/:id/cancel` | Any logged-in user (ownership checked in service) |
| POST | `/api/tokens/:id/transition` | COUNTER_STAFF, ORG_ADMIN, BUSINESS_OWNER |
| POST | `/api/reports` | CUSTOMER |
| GET | `/api/branches/:branchId/queue` | COUNTER_STAFF, ORG_ADMIN, BUSINESS_OWNER, SUPER_ADMIN |
| POST | `/api/branches/:branchId/queue/call-next` | COUNTER_STAFF, ORG_ADMIN, BUSINESS_OWNER |
| POST | `/api/organisations` | BUSINESS_OWNER |
| GET | `/api/organisations/mine` | BUSINESS_OWNER, ORG_ADMIN, COUNTER_STAFF, SUPER_ADMIN (+ must belong to the business) |
| GET | `/api/organisations/:orgId` | BUSINESS_OWNER, ORG_ADMIN, COUNTER_STAFF, SUPER_ADMIN (+ must belong to the business) |
| PUT | `/api/organisations/:orgId` | BUSINESS_OWNER |
| GET | `/api/organisations/:orgId/documents` | BUSINESS_OWNER, ORG_ADMIN, COUNTER_STAFF, SUPER_ADMIN (+ must belong to the business) |
| POST | `/api/organisations/:orgId/documents` | BUSINESS_OWNER |
| GET | `/api/organisations/:orgId/analytics` | BUSINESS_OWNER, ORG_ADMIN, COUNTER_STAFF, SUPER_ADMIN (+ must belong to the business) |
| GET | `/api/organisations/:orgId/members` | BUSINESS_OWNER, ORG_ADMIN, COUNTER_STAFF, SUPER_ADMIN (+ must belong to the business) |
| POST | `/api/organisations/:orgId/members` | BUSINESS_OWNER, ORG_ADMIN |
| PATCH | `/api/organisations/:orgId/members/:memberId` | BUSINESS_OWNER, ORG_ADMIN |
| DELETE | `/api/organisations/:orgId/members/:memberId` | BUSINESS_OWNER, ORG_ADMIN |
| GET | `/api/organisations/:orgId/branches` | BUSINESS_OWNER, ORG_ADMIN, COUNTER_STAFF, SUPER_ADMIN (+ must belong to the business) |
| POST | `/api/organisations/:orgId/branches` | BUSINESS_OWNER, ORG_ADMIN |
| PUT | `/api/branches/:branchId` | BUSINESS_OWNER, ORG_ADMIN |
| GET | `/api/branches/:branchId/hours` | BUSINESS_OWNER, ORG_ADMIN, COUNTER_STAFF, SUPER_ADMIN (+ must belong to the business) |
| PUT | `/api/branches/:branchId/hours` | BUSINESS_OWNER, ORG_ADMIN |
| GET | `/api/branches/:branchId/services` | BUSINESS_OWNER, ORG_ADMIN, COUNTER_STAFF, SUPER_ADMIN (+ must belong to the business) |
| POST | `/api/branches/:branchId/services` | BUSINESS_OWNER, ORG_ADMIN |
| PUT | `/api/services/:serviceId` | BUSINESS_OWNER, ORG_ADMIN |
| GET | `/api/branches/:branchId/counters` | BUSINESS_OWNER, ORG_ADMIN, COUNTER_STAFF, SUPER_ADMIN (+ must belong to the business) |
| POST | `/api/branches/:branchId/counters` | BUSINESS_OWNER, ORG_ADMIN |
| PUT | `/api/counters/:counterId` | BUSINESS_OWNER, ORG_ADMIN |
| GET | `/api/admin/organisations` | SUPER_ADMIN |
| GET | `/api/admin/organisations/:id` | SUPER_ADMIN |
| POST | `/api/admin/organisations/:id/review` | SUPER_ADMIN |
| PATCH | `/api/admin/organisations/:id/active` | SUPER_ADMIN |
| GET | `/api/admin/users` | SUPER_ADMIN |
| PATCH | `/api/admin/users/:id/status` | SUPER_ADMIN |
| GET | `/api/admin/audit-logs` | SUPER_ADMIN |
| GET | `/api/admin/analytics` | SUPER_ADMIN |
| GET | `/api/admin/reports` | SUPER_ADMIN |
| PATCH | `/api/admin/reports/:id` | SUPER_ADMIN |

## Key request/response examples

### Register / login
```http
POST /api/auth/register
{ "name": "Ali Khan", "email": "ali@example.com", "phone": "0300-1234567", "password": "Passw0rd1", "role": "CUSTOMER" }
```
`role` may only be `CUSTOMER` or `BUSINESS_OWNER`. Staff/admin accounts are created by an owner (`POST /organisations/:orgId/members`) - never by self-registration.
Password rules: 8+ chars, at least one letter and one number. Response: `{ user, token }`.

### Nearby search
`GET /api/search/businesses?lat=24.8607&lng=67.0011&radiusKm=10&category=clinic&page=1&limit=12`
or with a manual area: `?areaId=4&radiusKm=5` (area centre from the `areas` table).

* Only `APPROVED` + active businesses and active branches are returned; every item has `verified: true` precisely because of that.
* Sorted nearest first by `ST_Distance_Sphere` (straight-line metres). `distanceText` e.g. `"1.2 km"`; response `notice` says it is not road distance.
* Branches without coordinates are listed only when they match the chosen city/area; they have `distanceMeters: null` and `distanceUnavailable: true`.
* Validation: lat -90..90, lng -180..180, radius 0.5..100 km, lat and lng must be supplied together.

### Book a token
```http
POST /api/tokens          (CUSTOMER only, rate limited)
{ "serviceId": 1 }
```
Server checks (inside one MySQL transaction): service exists/active -> business APPROVED & active -> branch active -> online booking enabled (branch + service) -> today's opening hours (Asia/Karachi) -> at least one active counter -> next queue number reserved under a row lock -> daily limit -> customer has no active token for this service today. Returns the token with `queue: { position, waitingAhead, estimatedMinutes, estimateBasis }`.

### Estimated waiting time
`estimatedMinutes = ceil((waitingAhead + inProgress) / activeCounters) * averageServiceMinutes`
* `averageServiceMinutes` = mean serving->completed time of today's completed tokens when there are at least 3 samples (`estimateBasis: "recent_completed"`), otherwise the provider-configured average (`"provider_configured"`).
* If neither exists: `estimatedMinutes: null` (UI shows "unavailable") - a value is never invented.

### Token state machine
```
WAITING  -> CALLED | CANCELLED
CALLED   -> SERVING | NO_SHOW | CANCELLED
SERVING  -> COMPLETED
COMPLETED, CANCELLED, NO_SHOW  (terminal)
```
* `CALLED` is only reachable via `POST /branches/:id/queue/call-next` (picks the oldest WAITING token with `FOR UPDATE SKIP LOCKED`, so two staff never get the same token).
* Customers may only cancel their own token while `WAITING`.
* Every change writes a `token_events` row (and an `audit_logs` row).
* Invalid change -> `409 INVALID_TRANSITION`.

### Business verification
`POST /api/admin/organisations/:id/review` body `{ "decision": "APPROVE" }` or `{ "decision": "REJECT", "reason": "…(min 5 chars)" }`.
Owners can create branches/services/counters only after approval (`422 NOT_APPROVED` before). Editing name/category/government flag of an approved business sends it back to `PENDING`; editing a rejected one re-submits it.

## Socket.IO
Connect to the API origin with `auth: { token: "<JWT>" }` - connections without a valid token of an ACTIVE user are refused.

| Direction | Event | Payload | Who receives |
|---|---|---|---|
| client -> server | `branch:subscribe` (branchId, ack) | ack `{ ok }` | allowed for SUPER_ADMIN, or members of that branch's organisation (counter staff: only their branch). Customers are always refused. |
| server -> client | `queue:updated` | `{ branchId, serviceId, tokenId, status, event }` | clients in room `branch:<id>` |
| server -> client | `token:updated` | `{ tokenId, status }` | only the token's customer (`user:<id>` room) |
| server -> client | `tokens:refresh` | `{ serviceId }` | other customers waiting in the same service (their position changed) |
| server -> client | `notification:new` | `{ tokenId }` | the notified user |

Events are hints to re-fetch; MySQL via the REST API is always the source of truth.
