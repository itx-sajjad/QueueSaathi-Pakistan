# Database design - ER diagram

```mermaid
erDiagram
    users ||--o{ organisations : "owns (owner_id)"
    users ||--o{ organisation_members : "belongs to"
    organisations ||--o{ organisation_members : "has"
    categories ||--o{ organisations : "classifies"
    organisations ||--o{ branches : "has"
    organisations ||--o{ service_documents : "submits"
    organisations ||--o{ services : "offers"
    organisations ||--o{ listing_reports : "reported in"
    branches ||--o{ business_hours : "opens"
    branches ||--o{ counters : "has"
    branches ||--o{ services : "provides"
    branches ||--o{ organisation_members : "staff assigned"
    services ||--o{ queue_counters : "numbers per day"
    services ||--o{ tokens : "booked for"
    users ||--o{ tokens : "customer"
    branches ||--o{ tokens : "queue of"
    counters ||--o{ tokens : "serves"
    tokens ||--o{ token_events : "history"
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "performs"
    users ||--o{ recovery_requests : "requests"
    users ||--o{ listing_reports : "reports"

    users { int id PK  string email UK  string role  string status  string password_hash }
    categories { int id PK  string slug UK }
    areas { int id PK  string city  string name  decimal latitude  decimal longitude }
    organisations { int id PK  int owner_id FK  int category_id FK  string verification_status  bool is_government  bool is_demo  bool is_active }
    organisation_members { int id PK  int organisation_id FK  int user_id FK  string member_role  int branch_id FK  int counter_id FK }
    branches { int id PK  int organisation_id FK  string city  string area  decimal latitude  decimal longitude  bool online_booking_enabled }
    business_hours { int id PK  int branch_id FK  int day_of_week  time opens_at  time closes_at  bool is_closed }
    services { int id PK  int organisation_id FK  int branch_id FK  string code_prefix  int avg_service_minutes  int max_tokens_per_day  bool online_booking_enabled }
    counters { int id PK  int branch_id FK  string name  bool is_active }
    queue_counters { int service_id PK  date queue_date PK  int last_number }
    tokens { int id PK  int customer_id FK  int organisation_id FK  int branch_id FK  int service_id FK  int counter_id FK  date queue_date  int queue_number  string status }
    token_events { bigint id PK  int token_id FK  string from_status  string to_status  int actor_user_id FK }
    notifications { bigint id PK  int user_id FK  int token_id  bool is_read }
    audit_logs { bigint id PK  int actor_user_id  int organisation_id  string action  json details }
    recovery_requests { int id PK  int user_id FK  string token_hash UK  timestamp expires_at }
    listing_reports { int id PK  int organisation_id FK  int reporter_id FK  string status }
    service_documents { int id PK  int organisation_id FK  string doc_type  string title }
```
(`areas` is a stand-alone lookup table used for manual city/area selection.)

## Relationships explained
* **users** hold the global role (`CUSTOMER`, `BUSINESS_OWNER`, `COUNTER_STAFF`, `ORG_ADMIN`, `SUPER_ADMIN`). Passwords are stored only as bcrypt hashes.
* **organisations** are the "businesses". `verification_status` (`PENDING/APPROVED/REJECTED`) drives public visibility. `is_government` triggers the "unofficial listing" disclaimer; `is_demo` labels seed data.
* **organisation_members** is the organisation-isolation table: a user can act on a business only through a row here (`OWNER`, `ORG_ADMIN`, `COUNTER_STAFF`). Counter staff also carry `branch_id` (+ optional default `counter_id`).
* One organisation has many **branches** (with optional latitude/longitude and a CHECK that both are set or both NULL). A branch has seven **business_hours** rows (unique per day), many **counters** and many **services**.
* **queue_counters** holds `last_number` per (service, day). It is updated with `INSERT … ON DUPLICATE KEY UPDATE` inside the booking transaction, so concurrent bookings are serialised by the row lock.
* **tokens** reference customer, organisation, branch, service and (once called) a counter. `UNIQUE (service_id, queue_date, queue_number)` makes duplicate queue numbers impossible even if application code were wrong.
* **token_events** is the append-only status history of every token; **audit_logs** records security/admin actions (approvals, suspensions, staff changes, bookings…).
* **notifications** (in-app), **recovery_requests** (hashed, expiring password-reset tokens), **listing_reports** (customer reports for admins), **service_documents** (verification document references).

## Indexes worth noting
`idx_branch_coords (latitude, longitude)` and `idx_branch_city_area` for search; `idx_tokens_queue (branch_id, queue_date, status)` for the live queue and `call-next`; `idx_tokens_service_day`, `idx_tokens_customer`, `idx_org_status_active`, `idx_audit_org`.
