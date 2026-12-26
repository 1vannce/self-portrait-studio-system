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
  PAYMENTS ||--o| PAYMENT_REVERSALS : "reversed by"
  STAFF ||--o{ PAYMENT_REVERSALS : records
  STAFF |o--o{ AUDIT_LOGS : generates
  STAFF |o--o{ BOOKING_LINKS : "creates when issued by staff"
  CUSTOMERS |o--o{ BOOKING_LINKS : "opens"
  MESSENGER_CONTACTS |o--o{ BOOKING_LINKS : "opens"
  CUSTOMERS |o--o{ MESSENGER_CONTACTS : "linked after booking"

  CUSTOMERS {
    uuid id PK
    string full_name
    string email
    string mobile "nullable, unique when present"
    timestamp created_at
    timestamp updated_at
  }
  PACKAGES {
    uuid id PK
    string name
    text inclusions
    boolean is_quote_only "no fixed price or session length when true"
    decimal price "nullable for quote-only"
    int max_pax
    int included_pax
    int session_min "nullable for quote-only"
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
  PAYMENT_REVERSALS {
    uuid id PK
    uuid payment_id FK "unique; one reversal per payment"
    uuid staff_id FK
    string reason
    timestamp reversed_at
    timestamp created_at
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
  BOOKING_LINKS {
    uuid id PK
    uuid customer_id FK "nullable; exactly one owner"
    uuid messenger_contact_id FK "nullable; exactly one owner"
    string token_hash UK "SHA-256 of the raw token"
    timestamp expires_at
    timestamp used_at "nullable"
    timestamp revoked_at "nullable"
    uuid created_by_staff_id FK "nullable"
    timestamp created_at
  }
  MESSENGER_CONTACTS {
    uuid id PK
    string psid UK "page-scoped Messenger PSID"
    string display_name "nullable"
    uuid customer_id FK "nullable; linked after booking"
    timestamp created_at
    timestamp updated_at
  }
```

## Tables

| Table                  | Purpose                                        |
| ---------------------- | ---------------------------------------------- |
| `CUSTOMERS`            | Contact details for booking and photo delivery; `mobile` is optional and unique when present |
| `PACKAGES`             | Session packages managed by admins; quote-only packages have no fixed price or session length |
| `ADDONS`               | Extra items and their descriptions             |
| `RESERVATIONS`         | One booking and its session timer              |
| `RESERVATION_ADDONS`   | Add-ons attached to a booking                  |
| `PAYMENTS`             | Payments recorded by staff after the session   |
| `PAYMENT_REVERSALS`    | Payments an admin marked as recorded by mistake |
| `STAFF`                | Staff and admin accounts                       |
| `AUDIT_LOGS`           | History of data changes and logins             |
| `BLOCKED_DATES`        | Dates the studio is closed (holidays, events)  |
| `BOOKING_LINKS`        | Personal hashed-token links that open the portal |
| `MESSENGER_CONTACTS`   | Messenger PSIDs linked to customers after booking |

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
  checked_in --> cancelled : customer leaves before starting
  confirmed --> no_show : customer did not arrive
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
| `no_show`    | Customer did not arrive on the session date | Staff or system   |

- A guest over 10 minutes late may lose the slot. Staff move them to the next open one. The status stays `confirmed`.
- Staff can mark a `confirmed` booking as `no_show` from 10 minutes after its start time.
- Around 9:00 PM, 3 hours after closing, a daily job marks the bookings of that day that are still `confirmed` as `no_show`. It covers the last 7 days, so a missed run is caught up, and skips dates in `blocked_dates` and customers who were checked in for another booking that day. The audit log shows the actor as System.
- A walk-in starts as `checked_in`.
- Payment status is separate: `unpaid`, `partial` or `paid`. Compute it from the balance. A `completed` booking can still be `unpaid`.

## Business rules

### Booking and payment

- Booking is free. Customers pay after the session.
- Total = `package_price` + sum of (`quantity` x `unit_price`) + `overtime_charge`.
- Balance = total minus sum of payments that are not reversed.
- One reservation can have many payments.
- A payment is never edited or deleted. An admin reverses a wrong one, in full and once, with a reason. The right payment is then recorded as a new one. A reversal moves no money.

### Time slots

- A reservation starts on the hour and holds one hour (session plus photo selection). Start times run from 8:00 AM to 5:00 PM, Asia/Manila.
- No reservation starts during the lunch break, assumed to be 12:00 to 1:00 PM until the studio confirms it (`STUDIO_SCHEDULE_CONFIG.lunchBreak`).
- No new reservation starts on a date in `blocked_dates`. Reservations made before the date was blocked stay until staff reschedule or cancel them.
- The exclusion constraint `reservations_no_overlapping_holds` stops two reservations that are not `cancelled` or `no_show` from overlapping, each holding one hour from `scheduled_at` (custom SQL in `drizzle/0006_reservation_hold_overlap.sql`). A conflicting insert fails with SQLSTATE `23P01`.
- An extension is a second reservation in the next hour, each at the full package price.

### Package terms

- Quote-only packages have `is_quote_only = true`, `price = null`, and `session_min = null`; fixed packages require both price and session length. A check constraint enforces the pairing.
- `included_pax` is the number of people the package price covers (Solo/Duo 2, Squad 4). It cannot exceed `max_pax`.
- Kids aged 6 to 12 fill the included pax first. Only people beyond it need the extra-person or extra-kid add-on.
- Overtime is a studio-wide rule managed from the admin Packages panel. Updating it applies the same overtime rate and interval to every package row, including inactive ones, in one transaction with one audit entry per changed package. New packages inherit the current rule, and the first package establishes it.

### Booking links and Messenger contacts

- A booking link belongs to exactly one customer or one Messenger contact, enforced by a check constraint.
- Only the SHA-256 hash of the token is stored. A link lasts 24 hours, is single-use (`used_at` is set in the booking transaction), and is revoked when another link of the same owner is used. Issuing a newer link does not revoke earlier ones.
- A Messenger contact's PSID is unique. When a first-time Messenger contact confirms a booking, the portal creates a customer (name and email required, mobile optional) and links the contact to that customer in the same transaction.

### Occasion and backdrop

- `occasion` is optional and nullable.
- `backdrop` stores the chosen color. For Squad, it stores the starting color because the package allows unlimited colors.

### Price snapshots

- Copy `package_price`, `session_min`, `overtime_interval_min` and `overtime_rate` into the reservation at booking time.
- Changing the studio-wide overtime rule does not alter overtime terms already snapshotted on existing reservations.
- Copy `unit_price` into each reservation add-on.
- Only active, fixed-price packages can be booked through the portal; quote-only packages hand off to Messenger.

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
7. When does a missed booking count as a no-show? The FAQ says missed bookings are marked as no-shows but gives no time. The team assumes the end of the day it was booked for.
8. Who may reverse a wrong payment? Assumed: admins only.
9. Is reversing a wrong payment and recording the right one enough, or should refunds be tracked too?
10. Should a payment recorded again after a reversal keep the date the money came in? For now it gets the date it is recorded.
