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
| 5     | Reservation         | `reservations`        | Customer, Package, Staff  | In progress (booking creation and reads complete) |
| 6     | Reservation addon   | `reservation_addons`  | Reservation, Addon        | Partially implemented (created during booking) |
| 7     | Payment             | `payments`            | Reservation, Staff        | Not started           |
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
- [ ] Repository writes for staff-side status updates and session times
  (transactional booking creation exists in `src/modules/booking/booking.repository.ts`)
- [x] Service validation and output parsing for reservation reads
- [ ] Service validation for customer, package, schedule, pax, pets, backdrop,
  occasion, and status transitions (booking creation validates these; status
  transitions are still pending)
- [x] Generate unique reservation code
- [x] Copy package price, session length, and overtime terms into the reservation
  as a price snapshot
- [x] Enforce opening hours (8:00 AM-6:00 PM, Asia/Manila), extensions, and
  non-overlapping time-slot availability transactionally
- [ ] Validate allowed status transitions: confirmed, checked_in, in_session,
  completed, cancelled, no_show
- [ ] Record session start/end times and derive overtime charge
- [x] Reservations workspace table reads live data and shows a read-only detail panel
- [x] Staff-authorized server actions for reservation list and detail reads
- [ ] Staff-authorized server actions for reservation mutations and workflows
- [ ] Add focused tests for overbooking prevention, transitions, and snapshots
  (overbooking and snapshot tests exist; read tests exist; transition tests are pending)
- [x] Wire mutations into audit logging (booking creation writes audit entries;
  future staff-side mutations must do the same)

Rules:

- Client cannot set arbitrary reservation status or overwrite price snapshots.
- Cancellations and no-shows remain recorded; never hard delete reservations.
- Cross-subsystem changes must run in one transaction or have a defined
  compensating action.

## Phase 6: Reservation addon

Table: `reservation_addons` · Module: `src/modules/reservation-addon/`

- [ ] Repository CRUD scoped to a reservation (list by reservation, create,
  update quantity, remove before finalization if policy allows; rows are only
  inserted inside the booking transaction)
- [ ] Service validation for reservation/addon ownership and quantity limits
- [x] Copy addon unit price into the reservation add-on record at creation
- [ ] Reject quantity changes above 1 when the addon disallows quantity
  (booking creation clamps disallowed quantities to 1; update paths are pending)
- [ ] Server actions/route handlers with authenticated staff/admin access
- [ ] Add focused tests (booking tests cover creation pricing/rules only)
- [ ] Wire mutations into audit logging (reservation add-ons are not audited separately yet)

Rules:

- Reservation add-ons are part of the reservation total calculation.
- Unit price is a snapshot; later addon price changes do not affect existing rows.
- Removing an add-on from a finalized reservation requires an explicit
  correction/audit policy, not a silent delete.

## Phase 7: Payment

Table: `payments` · Module: `src/modules/payment/`

Not started. The `/payments` workspace screen currently reads client demo state
from `useFrontDesk`; no payment repository, service, or server actions exist.

- [ ] Repository CRUD with list by reservation, get by ID, create, and
  correction/reversal support
- [ ] Service validation for reservation, recording staff, method, amount,
  reference number, and paid-at time
- [ ] Calculate reservation total and balance from snapshots, add-ons, overtime,
  and payments; never store payment status
- [ ] Server actions/route handlers with authenticated staff/admin access
- [ ] Add focused tests for amount validation, balances, and reversal rules
- [ ] Wire mutations into audit logging

Rules:

- Methods are `cash` or `qrph`; require a reference number when applicable.
- Money is stored and computed with fixed-precision/decimal validation.
- Never delete finalized payments; use reversal or correction records.
- Completed reservations can still be unpaid; payment status is always derived.

## Phase 8: Audit log and cross-cutting integration

Table: `audit_logs` · Module: `src/modules/audit-log/`

In progress. The append-only repository (`insertAuditLogRepo`,
`getAuditLogsRepo`) and admin read action exist; there is no separate
`src/modules/audit-log/audit-log.service.ts` yet.

- [ ] Append-only repository and service for creating and querying audit logs
  (repository and admin read action exist; service layer pending)
- [x] Validate actor, action, table name, record ID, old/new values, and IP address
- [ ] Record login, logout, and failed-login events separately from data changes
  (login and failed login are recorded; logout is not yet)
- [x] Save audit entries in the same transaction as each data change
  (implemented for current staff, customer, package, add-on, and booking
  mutations; global overtime rule updates write one audit entry per changed
  package)
- [ ] Integrate audit writes into staff, customer, package, addon, reservation,
  reservation-addon, and payment mutation paths (staff, customer, package,
  addon, reservation creation, and booking-link paths are wired; remaining
  reservation, reservation-addon, and payment mutations do not exist yet)
- [x] Restrict audit-log reads to authorized admins
- [ ] Add tests ensuring audit records cannot be updated or deleted
- [ ] Review RLS and storage policies across all exposed public tables
  (RLS is enabled only on `blocked_dates`, `booking_links`, and `messenger_contacts`)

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
applied to each database before customers can use the portal. A staff workspace
screen for issuing booking links to existing customers is not built yet.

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

## Final release gate

- [ ] All entity repositories, services, actions/routes, and tests complete
- [x] Public booking portal wired to token validation, real availability, and
  booking submission with rate limiting
- [ ] Every public table exposed through Supabase has reviewed RLS policies with
  both `USING` and `WITH CHECK` on updates
- [ ] Storage assets are private and served through authorized signed URLs
- [ ] Audit logging is transactional across all mutation paths
- [ ] Financial, inventory, reservation, and audit invariants have tests
- [ ] `npm run lint`, `npm run test:run`, and `npm run build` pass
- [x] `docs/ARCHITECTURE.md`, `docs/PROJECT_STRUCTURE.md`, and this checklist
  reflect the implemented state
