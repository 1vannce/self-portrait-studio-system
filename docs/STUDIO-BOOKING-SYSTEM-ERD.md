# Studio Booking System ERD

## Diagram

```mermaid
erDiagram
  CUSTOMERS ||--o{ RESERVATIONS : makes
  PACKAGES ||--o{ RESERVATIONS : "chosen in"
  RESERVATIONS ||--o{ RESERVATION_ADDONS : includes
  ADDONS ||--o{ RESERVATION_ADDONS : "listed as"
  RESERVATIONS ||--o{ PAYMENTS : "paid by"
  STAFF ||--o{ PAYMENTS : records
  STAFF |o--o{ AUDIT_LOGS : generates

  CUSTOMERS {
    uuid id PK
    string full_name
    string email
    string mobile UK
    timestamp created_at
    timestamp updated_at
  }
  PACKAGES {
    uuid id PK
    string name
    text inclusions
    decimal price
    int max_pax
    int included_pax
    int session_min
    int selection_min
    int overtime_interval_min
    decimal overtime_rate
    boolean is_active
    timestamp created_at
    timestamp updated_at
  }
  ADDONS {
    uuid id PK
    string name
    text description
    decimal price
    string unit
    boolean allows_quantity
    boolean is_active
    timestamp created_at
    timestamp updated_at
  }
  RESERVATIONS {
    uuid id PK
    string code UK
    uuid customer_id FK
    uuid package_id FK
    timestamp scheduled_at
    int pax
    int pets
    string occasion "optional"
    string backdrop
    string status
    decimal package_price
    int session_min
    int overtime_interval_min
    decimal overtime_rate
    timestamp started_at
    timestamp ended_at
    decimal overtime_charge
    timestamp created_at
    timestamp updated_at
  }
  RESERVATION_ADDONS {
    uuid id PK
    uuid reservation_id FK
    uuid addon_id FK
    int quantity
    decimal unit_price
    timestamp created_at
    timestamp updated_at
  }
  PAYMENTS {
    uuid id PK
    uuid reservation_id FK
    uuid staff_id FK
    string method
    decimal amount
    string reference_no
    timestamp paid_at
    timestamp created_at
    timestamp updated_at
  }
  STAFF {
    uuid id PK
    uuid auth_user_id FK "nullable; references auth.users.id"
    string full_name
    string email UK
    string role
    boolean is_active
    timestamp created_at
    timestamp updated_at
  }
  AUDIT_LOGS {
    uuid id PK
    uuid staff_id FK
    string action
    string table_name
    uuid record_id
    jsonb old_values
    jsonb new_values
    string ip_address
    timestamp created_at
  }
  BLOCKED_DATES {
    uuid id PK
    date date UK
    string reason
    timestamp created_at
    timestamp updated_at
  }
```

## Tables

| Table                | Purpose                                        |
| -------------------- | ---------------------------------------------- |
| `CUSTOMERS`          | Contact details for booking and photo delivery |
| `PACKAGES`           | Session packages managed by admins             |
| `ADDONS`             | Extra items and their descriptions             |
| `RESERVATIONS`       | One booking and its session timer              |
| `RESERVATION_ADDONS` | Add-ons attached to a booking                  |
| `PAYMENTS`           | Payments recorded by staff after the session   |
| `STAFF`              | Staff and admin accounts                       |
| `AUDIT_LOGS`         | History of data changes and logins             |
| `BLOCKED_DATES`      | Dates the studio is closed (holidays, events)  |

## Allowed values

| Field                 | Values                                                                       |
| --------------------- | ---------------------------------------------------------------------------- |
| `reservations.status` | `confirmed`, `checked_in`, `in_session`, `completed`, `cancelled`, `no_show` |
| `payments.method`     | `cash`, `qrph`                                                               |
| `staff.role`          | `staff`, `admin`                                                             |
| `audit_logs.action`   | `create`, `update`, `deactivate`, `login`, `logout`, `login_failed`          |

## Status lifecycle

```mermaid
stateDiagram-v2
  [*] --> confirmed : booking submitted
  confirmed --> checked_in : customer arrives
  checked_in --> in_session : staff starts timer
  in_session --> completed : staff ends session
  confirmed --> cancelled : booking cancelled
  confirmed --> no_show : not arrived by closing
  completed --> [*]
  cancelled --> [*]
  no_show --> [*]
```

| Status       | Meaning                                     | Set by            |
| ------------ | ------------------------------------------- | ----------------- |
| `confirmed`  | Booking submitted                           | System            |
| `checked_in` | Customer arrived                            | Staff             |
| `in_session` | Timer is running                            | Staff             |
| `completed`  | Session ended                               | Staff             |
| `cancelled`  | Booking called off                          | Customer or staff |
| `no_show`    | Customer did not arrive on the session date | System            |

- A guest over 10 minutes late may lose the slot. Staff move them to the next open one. The status stays `confirmed`.
- At closing, the system marks remaining `confirmed` bookings for that day as `no_show`.
- Payment status is separate: `unpaid`, `partial` or `paid`. Compute it from the balance. A `completed` booking can still be `unpaid`.

## Business rules

### Booking and payment

- Booking is free. Customers pay after the session.
- Total = `package_price` + sum of (`quantity` x `unit_price`) + `overtime_charge`.
- Balance = total minus sum of payments.
- One reservation can have many payments.

### Time slots

- A reservation starts on the hour and holds one hour (session plus photo selection). Start times run from 8:00 AM to 5:00 PM, Asia/Manila.
- No reservation starts during the lunch break, assumed to be 12:00 to 1:00 PM until the studio confirms it (`STUDIO_SCHEDULE_CONFIG.lunchBreak`).
- No reservation starts on a date in `blocked_dates`.
- The exclusion constraint `reservations_no_overlapping_holds` stops two reservations that are not `cancelled` or `no_show` from overlapping, each holding one hour from `scheduled_at` (custom SQL in `drizzle/0006_reservation_hold_overlap.sql`). A conflicting insert fails with SQLSTATE `23P01`.
- An extension is a second reservation in the next hour, each at the full package price.

### Included pax

- `included_pax` is the number of people the package price covers (Solo/Duo 2, Squad 4). It cannot exceed `max_pax`.
- Kids aged 6 to 12 fill the included pax first. Only people beyond it need the extra-person or extra-kid add-on.

### Occasion and backdrop

- `occasion` is optional and nullable.
- `backdrop` stores the chosen color. For Squad, it stores the starting color because the package allows unlimited colors.

### Price snapshots

- Copy `package_price`, `session_min`, `overtime_interval_min` and `overtime_rate` into the reservation at booking time.
- Copy `unit_price` into each reservation add-on.

### Add-ons

- Make (`reservation_id`, `addon_id`) unique.
- Lock quantity to 1 when `allows_quantity` is false.

### CRUD

- Only admins create, update or deactivate packages and add-ons.
- Deactivate with `is_active = false`. Do not hard delete.
- The portal shows active records only.

### Audit logs

- Logs are append-only.
- An overwrite is an `update`. `old_values` and `new_values` show the change.
- `staff_id` is null for portal bookings and unknown failed logins.
- `record_id` is null when no record applies.
- Save each data change and its log in one transaction.
- Never log passwords, one-time codes or tokens.

## Open questions for the client

1. What is the overtime rate?
2. Is overtime billed every 15 or 30 minutes?
3. Does a 12-year-old pay the extra kid fee?
4. How do you charge guests beyond the package pax?
5. Does photo selection block the next slot?
6. Does the advance payment rule for past no-shows still apply?
