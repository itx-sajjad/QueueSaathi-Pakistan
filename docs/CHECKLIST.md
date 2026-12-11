# Final feature checklist
Legend: **Tested** = covered by an automated test that was executed and passed in the build environment (Linux, MySQL 8.0.46, Node 22). **Verified in browser** = exercised through the real UI with a scripted headless Chromium run (25 checks passed, no console errors). **Not tested** = implemented but not covered by an automated check.

| # | Feature | Status | Evidence |
|---|---|---|---|
| 1 | React + Vite + Tailwind frontend, reusable components, responsive | Implemented | Production build OK; browser run incl. 390 px mobile layout (no horizontal overflow) |
| 2 | Five role dashboards (customer, owner, org admin, counter staff, platform admin) | Implemented | Verified in browser: customer, staff, admin, owner. **Org-admin UI not browser-tested** (shares owner pages; API permissions tested) |
| 3 | Registration / login / logout / profile / password change | Implemented, Tested | api.test.js |
| 4 | Password recovery | Implemented (dev mode: token returned in API response, no email) | Tested; real email sending **pending** |
| 5 | Server-enforced RBAC, org & branch isolation | Implemented, Tested | cross-org, staff-branch, customer privacy, admin-only tests |
| 6 | Nearby search (GPS, manual area, radius, category, nearest-first, missing coordinates, validation) | Implemented, Tested | api.test.js; browser check of area search. **Browser GPS permission flow itself not tested** (needs a real device prompt) |
| 7 | Business verification workflow (pending -> approve/reject with reason, re-submit, no badge before approval, gov-type disclaimer) | Implemented, Tested | api.test.js + browser approval |
| 8 | Branches, services, counters, opening hours, staff management | Implemented | API tested (permissions, validation, hours); owner pages verified for rendering only - **forms (add/edit modals) not browser-tested** |
| 9 | Token booking engine (transaction + row lock + UNIQUE key, all rules) | Implemented, Tested | 20 parallel bookings -> 20 unique numbers; double-submit -> 1 token; daily limit under concurrency |
| 10 | State machine + token_events history | Implemented, Tested | invalid transitions 409; events asserted |
| 11 | Queue position & estimate (documented; "unavailable" when unknown) | Implemented, Tested | |
| 12 | Socket.IO live updates with authenticated sockets and authorised rooms | Implemented, Tested | socket.test.js + browser: customer sees Called/Serving/Completed without reload |
| 13 | Notifications (in-app) | Implemented | API tested; bell verified present |
| 14 | Analytics & reports (org + platform) | Implemented | API tested; owner/admin pages rendered in browser |
| 15 | Audit logs, listing reports | Implemented, Tested | |
| 16 | Security middleware (helmet, CORS allow-list, rate limits, validation, safe errors) | Implemented | Headers + CORS tested. **Rate limiting is disabled in the test environment** (generous limits), so the limiter itself is not asserted |
| 17 | schema.sql, seed.sql (demo, labelled), ERD (Mermaid) | Done | Loaded into MySQL 8 repeatedly |
| 18 | API docs + Postman collection | Done | 50 requests generated; all returned the expected status when executed by the bundled runner. **Not imported into the Postman desktop app** |
| 19 | README with Windows instructions | Done | **The project was built and tested on Linux, not on Windows** - commands are standard but not executed on a Windows PC |

## Pending / known limitations
* No email/SMS delivery (password reset, notifications are in-app only).
* Verification documents are stored as references (type/title/reference), not uploaded files.
* Bookings are for the current day only (queue is per service per day).
* No automated front-end unit tests; UI was checked with the scripted browser run above.
* One API instance only (Socket.IO needs a Redis adapter to scale out).
* Estimated waiting time is a rough documented formula, not a guarantee.
* Staff/admin accounts for a business are created by the owner/org admin with a temporary password (no invite emails).
