# Implementation Phases Checklist

Chronological checklist for completing the entity modules after the schema,
Zod DTOs, and seed data are in place. Work top to bottom; complete the shared
checks for each entity before moving on.

## Order overview

| Phase | Entity              | Table                 | Depends on                | Current status        |
| ----- | ------------------- | --------------------- | ------------------------- | --------------------- |
| 1     | Staff               | `staff`               | None                      | Complete              |
| 2     | Customer            | `customers`           | None                      | Complete              |
| 3     | Package             | `packages`            | None                      | Complete              |
| 4     | Addon               | `addons`              | None                      | Complete              |
| 5     | Reservation         | `reservations`        | Customer, Package, Staff  | Complete              |
| 6     | Reservation addon   | `reservation_addons`  | Reservation, Addon        | Complete |
| 7     | Payment             | `payments`, `payment_reversals` | Reservation, Staff | Built (studio to confirm the reversal rules) |
| 8     | Audit log           | `audit_logs`          | Staff, all mutated tables | In progress           |

Phases 2, 3, and 4 are independent roots and may be developed in parallel.
Reservations and payments cannot be completed correctly until their
dependencies exist.

## Shared completion checklist

Apply these items to every entity phase unless the phase says otherwise:

- [ ] Repository functions in `src/modules/<entity>/<entity>.repository.ts`
  use Drizzle only, run server-side, and validate inputs/outputs with the
  existing Zod DTOs.
- [ ] Service functions in `src/modules/<entity>/<entity>.service.ts` own
  validation, business rules, authorization inputs, and orchestration.
- [ ] Server actions or route handlers validate external input with Zod,
  authenticate and authorize the actor on the server, and never trust an actor
  ID or role sent by the browser.
- [ ] Updates refresh `updated_at`; records are deactivated instead of hard
  deleted where the glossary requires it.
- [ ] Required RLS policies and any migration changes are reviewed before
  exposing the entity to client-side access.
- [ ] Focused tests cover validation, happy paths, business rules, and failure
  behavior.
- [ ] `npm run lint`, `npm run test:run`, and `npm run build` pass.
- [ ] Relevant docs are updated when a boundary, workflow, or rule changes.

## Phase 1: Staff

Table: `staff` · Module: `src/modules/staff/`

- [x] Repository CRUD (`insert`, list, get by ID, update, deactivate)
- [x] Service wrappers with ID and DTO validation
- [x] Server actions/route handlers (`staff.actions.ts`)
- [x] Admin-only authorization for create, update, role changes, and deactivation
- [x] Prevent duplicate email handling with a clear conflict response
- [x] Protect against deactivating the last active admin
- [x] Add focused repository/service tests
- [x] Wire staff mutations into audit logging in phase 8

Role rules:

- Staff accounts have role `staff` or `admin`.
- Deactivation sets `isActive` to `false`; never hard delete a staff account.
- Role changes and deactivation require an authenticated admin.

## Phase 2: Customer

Table: `customers` · Module: `src/modules/customers/`

- [x] Repository CRUD (insert, list, get by ID, get by mobile, update)
- [x] Service validation and duplicate-mobile handling
- [x] Server actions/route handlers with authenticated access
- [x] Decide whether deletion is forbidden; prefer explicit deactivation or
  no-delete policy before adding any delete path
- [x] Add focused tests
- [x] Wire mutations into audit logging

Rules:

- `mobile` is unique and normalized.
- Email is validated with the shared schema.
- Customer contact details must not be logged or exposed to unauthorized users.
- Customers are never hard deleted: reservations reference them with
  `ON DELETE RESTRICT`, and the table has no deactivation flag yet.

## Phase 3: Package

Table: `packages` · Module: `src/modules/package/`

- [x] Repository CRUD with list, get by ID, create, update, and deactivate
- [x] Service validation for prices, pax, session, selection, and overtime fields
- [x] Handle quote-only package (no fixed price or duration) explicitly
- [x] Server actions/route handlers restricted to admins
- [x] Admin package create/edit modal (`PackageEditorDialog`) with fixed-price and quote-only terms
- [x] Hide and submit `null` for price and session length on quote-only packages
- [x] Studio-wide overtime rule editor (`PackageOvertimeDialog`) updating every package transactionally with per-package audit entries
- [x] New packages inherit the current shared overtime rule; the first package establishes the initial rule
- [x] Add focused package action, service, repository, and panel tests
- [x] Wire mutations into audit logging, including global overtime updates

Rules:

- Deactivate instead of deleting packages referenced by reservations.
- Prices use the shared decimal/money validation, never floating-point math.
- Quote-only packages store no fixed price or session length; fixed packages
  require both. A database check constraint enforces the pairing.
- Later price changes must not alter existing reservation price snapshots.
- Overtime is a studio-wide rule, not a per-package setting. Editing it through
  the Packages panel updates all package rows, including inactive ones, in one
  transaction and writes an audit entry for each changed package.
- New packages inherit the current shared overtime rule. The first package
  establishes the initial rule.
- Booking creation snapshots the package overtime terms into each reservation,
  so later overtime rule changes do not alter existing reservations.

## Phase 4: Addon

Table: `addons` · Module: `src/modules/addon/`

- [x] Repository CRUD with list, get by ID, create, update, and deactivate
- [x] Service validation for price, unit, description, and quantity behavior
- [x] Enforce quantity rules: add-ons that do not allow quantity are locked to 1
- [x] Server actions/route handlers restricted to admins
- [x] Add focused tests
- [x] Wire mutations into audit logging

Rules:

- Deactivate instead of deleting add-ons referenced by reservation add-ons.
- Prices use the shared decimal/money validation.
- Unit price is copied into reservation add-ons at booking time.

## Phase 5: Reservation

Table: `reservations` · Module: `src/modules/reservations/`

- [x] Repository reads for the reservation list and detail by ID/code
  (`src/modules/reservations/reservation.repository.ts`)
- [x] Repository writes for front desk reservations, status steps, session times,
  and rescheduling, each with a row lock and an audit entry
- [x] Service validation for customer, package, schedule, pax, pets, backdrop,
  occasion, and status transitions
- [x] Generate unique reservation code
- [x] Copy package price, session length, and overtime terms into the reservation
  as a price snapshot
- [x] Enforce opening hours (8:00 AM-6:00 PM, Asia/Manila), extensions, and
  non-overlapping time-slot availability transactionally
- [x] Validate allowed status transitions in `reservation.rules.ts`
- [x] Record session start/end times and derive overtime charge
- [x] Today and Reservations read live data and share one reservation panel
- [x] Staff-authorized server actions for reservation reads and changes
- [x] Focused tests for overbooking prevention, transitions, and snapshots
- [x] Wire mutations into audit logging
- [x] Mark remaining confirmed reservations as no-shows at closing
  (`src/modules/reservations/no-show.service.ts`; off until `CRON_SECRET` is set)

Rules:

- Client cannot set arbitrary reservation status or overwrite price snapshots.
- Cancellations and no-shows remain recorded; never hard delete reservations.
- Cross-subsystem changes must run in one transaction or have a defined
  compensating action.

## Phase 6: Reservation addon

Table: `reservation_addons` · Module: `src/modules/reservation-addon/`

- [x] Add, change, or take off an add-on on a reservation (quantity 0 takes it off)
- [x] Copy addon unit price into the reservation add-on record at creation
- [x] Reject quantity above 1 when the addon disallows quantity
- [x] Refuse taking add-ons off after the session is completed
- [x] Staff-authorized server action
- [x] Add focused tests
- [x] Wire mutations into audit logging

Rules:

- Reservation add-ons are part of the reservation total calculation.
- Unit price is a snapshot; later addon price changes do not affect existing rows.
- Removing an add-on from a finalized reservation requires an explicit
  correction/audit policy, not a silent delete.

## Phase 7: Payment

Tables: `payments`, `payment_reversals` · Module: `src/modules/payments/`

- [x] Record a payment with the reservation row locked
- [x] Validate method, amount, QRPh reference number, and reservation status; the
  recording staff and paid-at time come from the server
- [x] Calculate total and balance from snapshots, add-ons, overtime, and
  payments; payment status is never stored
- [x] Staff-authorized server action
- [x] Add focused tests for amounts, balances, and references
- [x] Wire mutations into audit logging
- [x] Reverse a wrong payment, admin only, with a reason and an audit entry
- [ ] OH MEDIA confirms who may reverse a payment and whether a reason is enough

Rules:

- Methods are `cash` or `qrph`; require a reference number when applicable.
- Money is stored and computed with fixed-precision/decimal validation.
- Never delete finalized payments; use reversal or correction records.
- Completed reservations can still be unpaid; payment status is always derived.

## Phase 8: Audit log and cross-cutting integration

Table: `audit_logs` · Module: `src/modules/audit-log/`

In progress. The admin read action goes through `audit-log.service.ts`. Data
changes still write their entry inside the module's transaction with
`insertAuditLogRepo`; sign-in events are written on a best-effort basis. The
RLS review is open.

- [x] Append-only repository and service for creating and querying audit logs
  (data-change writes use the repository inside each transaction, sign-in
  events are written on a best-effort basis, and reads use the service)
- [x] Validate actor, action, table name, record ID, old/new values, and IP address
- [x] Record login, logout, and failed-login events separately from data changes
- [ ] Save audit entries in the same transaction as each data change
  (implemented for current staff, customer, package, add-on, and booking
  mutations; global overtime rule updates write one audit entry per changed
  package; booking links issued without a staff member, booking link use and
  revocation, and Messenger contact updates write no entry)
- [x] Integrate audit writes into staff, customer, package, addon, reservation,
  reservation-addon, and payment mutation paths
- [x] Restrict audit-log reads to authorized admins
- [x] Add tests ensuring audit records cannot be updated or deleted
  (they check the source code; the database itself does not block it)
- [ ] Review RLS and storage policies across all exposed public tables
  (RLS is enabled on every table with no policies; the app uses no Supabase
  Storage, so there are no storage policies to review)

Rules:

- Audit logs are append-only; never expose update or delete operations.
- Do not store secrets, tokens, or raw credentials in `old_values` or
  `new_values`.
- Cross-subsystem changes must include actor, time, source operation, previous
  value where appropriate, and resulting value.

## Customer booking portal

Route: `/portal` · Module: `src/modules/booking/portal/`

Phase 1 (public UI) and Phase 2 (real data and booking submission) are
complete, and the Botcake booking-link endpoint issues links for Messenger
contacts. The `booking_links` and `messenger_contacts` migrations must be
applied to each database before customers can use the portal. Staff create links
for existing customers on the Booking links screen.

- [x] Thin public wrapper at `src/app/(public)/portal/page.tsx`
- [x] Add `/portal` to the proxy allowlist while keeping workspace routes protected
- [x] Extract the portal flow into `src/modules/booking/portal/components/` and reusable
  primitives into `src/components/ui/`
- [x] Scope portal styles under `portal.module.css`
- [x] Render fixture packages, schedule, confirmation, and success states
- [x] Route the Custom Package to Messenger instead of a fake quote submission
- [x] Load the Leaflet map client-side with an address fallback when Mapbox is
  not configured
- [x] Add tests for the flow reducer, display pricing, schedule helpers, and
  public-path allowlist
- [x] Resolve the personal booking-link token on the server and show a neutral
  invalid/expired state
- [x] Load active packages, add-ons, studio details, and real availability from
  server services
- [x] Submit fixed-price bookings through the existing booking service using
  `CreateBookingDTO` and server-authoritative pricing
- [x] Add rate limiting, token-safe logging, conflict handling, and real
  confirmation details
- [x] Add production metadata/header safeguards and portal action tests
- [x] Add the staff Booking links screen for existing customers

## Final release gate

- [ ] All entity repositories, services, actions/routes, and tests complete
- [x] Public booking portal wired to token validation, real availability, and
  booking submission with rate limiting
- [ ] Every public table exposed through Supabase has reviewed RLS policies with
  both `USING` and `WITH CHECK` on updates
- [ ] Storage assets are private and served through authorized signed URLs
  (not applicable today: the app uses no Supabase Storage)
- [ ] Audit logging is transactional across all mutation paths
  (staff changes save their entry in the same transaction; booking links issued
  without a staff member, booking link use and revocation, and Messenger
  contact updates write no entry)
- [ ] Financial, inventory, reservation, and audit invariants have tests
- [ ] `npm run lint`, `npm run test:run`, and `npm run build` pass
- [x] `docs/ARCHITECTURE.md`, `docs/PROJECT_STRUCTURE.md`, and this checklist
  reflect the implemented state
