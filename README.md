# QueueSaathi Pakistan
**Find Nearby. Book Your Token. Save Your Time.**

Full-stack web platform: customers discover nearby registered businesses, book online tokens and track their queue live; businesses register, get verified, manage branches/services/counters; staff run the queue; a platform admin verifies and monitors everything.

| Layer | Tech |
|---|---|
| Frontend | React 19 + Vite + JavaScript/JSX, Tailwind CSS 4, React Router, Axios, Socket.IO client |
| Backend | Node.js + Express (REST), Socket.IO, zod validation, JWT auth, bcrypt |
| Database | MySQL 8 (`mysql2` pool, transactions, row locking, `ST_Distance_Sphere`) |
| Testing | Node's built-in test runner + Supertest + socket.io-client (52 tests), Postman collection, Playwright browser check (see CHECKLIST) |

```
queuesaathi-pakistan/
  frontend/    React + Vite + Tailwind app (src/components, layouts, pages, routes, hooks, services, context, utils)
  backend/     Express API (src/config, controllers, routes, middleware, services, validators, sockets, utils)
  database/    schema.sql, seed.sql (demo data), setup.js (one-command DB setup)
  docs/        ERD.md (Mermaid ER diagram), API.md (endpoints, rules, sockets), CHECKLIST.md (what is done/tested/pending)
  postman/     QueueSaathi.postman_collection.json (+ generator/runner script)
  tests/       automated API + Socket.IO tests
  .env.example .gitignore README.md
```
> The backend keeps SQL inside `services/` (no separate `repositories/` layer) to keep the project small and readable.

---
## 1. Install the required software (Windows)
| Software | Version | Notes |
|---|---|---|
| Node.js LTS | **20 or newer** (22 recommended) | https://nodejs.org - tick "Add to PATH". Check: `node -v` |
| MySQL Community Server | **8.0 or newer** (required for `ST_Distance_Sphere` and row-lock `SKIP LOCKED`) | https://dev.mysql.com/downloads/installer/ - remember the **root password** you set. |
| Git | any | https://git-scm.com |
| Postman (optional) | any | https://www.postman.com/downloads/ |
| VS Code (optional) | any | |

Check MySQL is running: open **Services** (Win+R -> `services.msc`) and make sure `MySQL80` is *Running*.

## 2. Configure environment variables
Open **PowerShell** and go to the project root (the folder that contains this README):
```powershell
cd C:\path\to\queuesaathi-pakistan
Copy-Item .env.example .env
notepad .env
```
Edit at least: `DB_PASSWORD` (your MySQL root password) and `JWT_SECRET` (generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`). `.env` is git-ignored - never commit it.

## 3. Create the database, tables and demo data
**Easiest (no mysql command needed)** - run from `backend\`:
```powershell
cd backend
npm install
npm run db:setup
```
This creates the `queuesaathi` database, runs `database/schema.sql` and `database/seed.sql`. (**It drops and recreates all tables** - only run it on a fresh/dev database.)

*Alternative with the MySQL CLI* (run from the project root; adjust the path/version if different):
```powershell
$mysql = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
& $mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS queuesaathi CHARACTER SET utf8mb4;"
cmd /c "`"$mysql`" -u root -p queuesaathi < database\schema.sql"
cmd /c "`"$mysql`" -u root -p queuesaathi < database\seed.sql"
```
(PowerShell does not support `<` redirection, hence `cmd /c`.)

## 4. Start the backend (port 5000)
From `backend\` (after `npm install`):
```powershell
npm run dev        # auto-restarts on file changes   (or: npm start)
```
You should see `MySQL connected` and `QueueSaathi API running on http://localhost:5000`. Test: open http://localhost:5000/api/health.

## 5. Start the frontend (port 5173) - in a second PowerShell window
```powershell
cd C:\path\to\queuesaathi-pakistan\frontend
Copy-Item .env.example .env      # API base URL: VITE_API_URL=http://localhost:5000/api
npm install
npm run dev
```
Open **http://localhost:5173**. The backend CORS only allows the origin in `CLIENT_ORIGIN` (default `http://localhost:5173`) - use `localhost`, not `127.0.0.1`, or change `CLIENT_ORIGIN`.

## 6. Demo accounts (all passwords: `Demo@12345`)
| Role | Email |
|---|---|
| Customer | customer@demo.queuesaathi.pk (also customer2@…) |
| Business owner | owner@demo.queuesaathi.pk (clinic + gov-type + …), owner2@… (bank), owner3@… (pending business) |
| Organisation admin | orgadmin@demo.queuesaathi.pk |
| Counter staff | staff@demo.queuesaathi.pk (Gulshan clinic), staff2@… (bank Saddar) |
| Platform admin | admin@demo.queuesaathi.pk |

All seeded businesses are clearly labelled **[DEMO]** - they are fictional, not real verified businesses. The "Citizen Registration Centre" is an unofficial government-*type* demo listing with a visible disclaimer; QueueSaathi is **not** integrated with NADRA or any government body.

> **Booking only works inside a branch's opening hours (Karachi time).** Seed hours are 09:00-21:00. For a demo outside those hours, log in as the owner -> *Branches & services* -> *Opening hours*, or run the Postman step "Set opening hours".

## 7. Demonstrate the main workflows to your teacher (10 minutes)
1. **Home -> Search**: pick *Gulshan-e-Iqbal* (or press *Use my current location*) -> results sorted nearest first with "km away"; note the straight-line-distance notice, *Demo data* badges and the *Verified* badge. Open *Citizen Registration Centre* to show the unofficial-listing disclaimer and that walk-in-only services cannot be booked.
2. **Verification workflow**: register a new *business owner* -> *Business profile* -> submit. Show it is **not** visible in search and the owner cannot add branches yet. Log in as **admin** -> *Verifications* -> Review -> Approve (or Reject with a reason). Owner now adds branch, hours, counter, service; business appears publicly with Verified badge.
3. **Booking**: log in as **customer** -> open *Al-Shifa Family Clinic* -> *Book token* -> confirm. Show token code, queue position and estimated wait (and "unavailable" when no average is configured).
4. **Real-time**: keep the customer's token page open. In another browser/incognito window log in as **staff@demo…** -> *Call next*. The customer page switches to **Called -> Serving -> Completed live**, without refresh; the bell shows notifications.
5. **Roles & security**: try http://localhost:5173/admin as staff (redirected); in Postman show `403` for cross-organisation access (collection folder 2/4/5). Show **Audit log** in the admin dashboard.
6. **Owner/Org admin dashboards**: analytics (tokens/day, average wait & service time, busy hours), staff management, branch/service/counter/hours management.
7. **Concurrency** (explain + show test): `npm test` runs 20 simultaneous bookings and asserts 20 distinct queue numbers.

## 8. Automated tests
```powershell
cd backend
npm test
```
* Uses a **separate database `queuesaathi_test`** (dropped and rebuilt from `schema.sql` + `seed.sql` on every run) with the credentials in `.env` - the MySQL user needs permission to create databases (root does).
* Covers: registration/login/invalid credentials, password reset, role & ownership permissions, suspension, verification workflow, nearby search (distance sort, radius, manual area, missing coordinates, invalid input, SQL-injection text), booking rules (disabled online booking, closed/outside hours, no counter, daily limit), concurrent booking (20 parallel -> 20 unique numbers, double-submit -> 1 token), call-next race, state-machine transitions, cross-organisation access, customer privacy, validation/error handling, CORS and security headers, and Socket.IO authentication / room access / live events.

## 9. Postman
1. Postman -> **Import** -> `postman/QueueSaathi.postman_collection.json`.
2. The collection variable `baseUrl` is `http://localhost:5000/api`.
3. Run folders **in order 0 -> 5** (right-click collection -> *Run*). Logins save tokens into collection variables automatically; later requests use them. Requests marked "(expect 4xx)" show the security rules.
4. The same requests can be run from the terminal: `node postman/build-collection.js --run` (needs the API running).

## 10. Configuration reference
| Variable | Meaning |
|---|---|
| `PORT` | API port (5000) |
| `DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME` | MySQL connection |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing key (required to be strong in production) and lifetime |
| `CLIENT_ORIGIN` | Allowed front-end origin(s) for CORS and Socket.IO |
| `APP_TIMEZONE` | Time zone used for opening hours and "today" (default `Asia/Karachi`) |
| frontend `VITE_API_URL`, `VITE_SOCKET_URL` | Where the React app finds the API / sockets |

## 11. Troubleshooting
| Problem | Fix |
|---|---|
| `Cannot connect to MySQL` / `ECONNREFUSED` | Start the MySQL80 service; check `DB_HOST/DB_PORT` in `.env`. |
| `Access denied for user 'root'` | Wrong `DB_PASSWORD` in `.env`. |
| `Unknown database 'queuesaathi'` | Run `npm run db:setup` from `backend\`. |
| `Server requested authentication using caching_sha2_password…` | Already handled for `localhost`/`127.0.0.1`; for another host connect over TLS or use a MySQL user with `mysql_native_password`. |
| `Cannot find module …mysql2` when running `db:setup` | Run `npm install` inside `backend\` first. |
| Browser shows CORS error / "Cannot reach the server" | Backend not running, or you opened `http://127.0.0.1:5173`. Use `http://localhost:5173` or set `CLIENT_ORIGIN`. |
| Port 5000/5173 already in use | Change `PORT` (and `VITE_API_URL`, `CLIENT_ORIGIN`) or stop the other program: `netstat -ano \| findstr :5000`. |
| "Online booking disabled / outside opening hours" | Expected business rule - set opening hours for today (see section 6 note). |
| `ST_Distance_Sphere does not exist` | You are on MySQL < 5.7.6 / not MySQL 8 - install MySQL 8. |
| Live updates show "connecting" | Backend must be running; the token page also works without sockets (refresh). |
| Scripts disabled in PowerShell | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |

## 12. Upload to GitHub
```powershell
cd C:\path\to\queuesaathi-pakistan
git init
git add .
git status          # confirm .env, node_modules and dist are NOT listed
git commit -m "QueueSaathi Pakistan - full-stack project"
git branch -M main
git remote add origin https://github.com/<your-username>/queuesaathi-pakistan.git
git push -u origin main
```
Create the empty repository on GitHub first. **Never commit `.env`** (only `.env.example`). If you ever pushed a secret, rotate it.

## 13. Safe deployment guidance
* Set `NODE_ENV=production`, a long random `JWT_SECRET` (the server refuses weak ones in production), real `DB_*` credentials for a **dedicated MySQL user** (not root) with rights only on the `queuesaathi` database.
* Do **not** run `seed.sql` (demo accounts share a public password) on a real deployment; create the first platform admin manually and remove demo users.
* Serve everything over **HTTPS**; set `CLIENT_ORIGIN` to your exact site URL; build the frontend with `npm run build` (static files in `frontend/dist`) and host behind a reverse proxy (Nginx/Caddy) that also proxies `/socket.io`.
* Password-reset emails are not implemented (no mail service); in production the reset token is **not** returned by the API. Add an email provider before relying on it.
* Back up MySQL regularly; keep Node and npm dependencies updated (`npm audit`).
* Running several API instances needs a Socket.IO adapter (e.g. Redis) so room events reach all instances.

## 14. Security summary
bcrypt password hashing · JWT bearer auth (user re-loaded from DB on every request so suspension is instant) · server-side role + organisation + branch checks on every protected route · zod input validation · parameterised SQL only · rate limits on login/registration/reset/booking · helmet headers · CORS allow-list · generic error messages (no stack traces/SQL) · audit log · Socket.IO connections authenticated and room joins authorised · no secrets in frontend code.
*Note:* the JWT is kept in `localStorage` (simple for a course project; protects against CSRF but is readable by injected scripts). React escapes output and the API serves no HTML, but a hardened production system might prefer httpOnly cookies + CSRF tokens.
