# Architecture

## Purpose

Self Portrait Studio is an operations application built around three connected
business subsystems:

1. **Booking & Reservation** — availability, reservations, reservation
   lifecycle, customer/guest details, and reservation history.
2. **Point of Sale (POS) & Billing** — orders, line items, billing, payments,
   receipts, and payment lifecycle.
3. **Inventory & Supply Management** — items, stock levels, suppliers, stock
   movements, and replenishment workflows.

The application is intentionally split between a browser-facing UI, trusted
Next.js server code, Supabase services, and server-only provider integrations.
The subsystem boundary is a business boundary, not a security boundary: all
cross-subsystem changes must remain transactional where the domain requires it
and must be authorized server-side.

## Stack and responsibilities

| Layer            | Technology                        | Responsibility                                                        |
| ---------------- | --------------------------------- | --------------------------------------------------------------------- |
| Application      | Next.js App Router                | UI, route handlers, server-side orchestration, and request boundaries |
| UI system        | Tailwind CSS + shadcn/ui          | Accessible, reusable presentation components                          |
| Auth and storage | Supabase Auth + Storage           | Session identity and restricted operational documents/assets          |
| Database         | Supabase PostgreSQL               | Persistent application data, constraints, and access control          |
| Data access      | Drizzle ORM + postgres.js         | Typed schema, server-side queries, and migrations                     |
| Validation       | Zod + drizzle-zod                 | Input validation and schemas derived from database tables             |
| Providers        | Botcake, payment service, Contavo | Messaging, payments, and external operational workflows               |
| Deployment       | AWS (planned)                     | Runtime hosting and operational infrastructure                        |

## Subsystem boundaries

### Booking & Reservation

This subsystem owns availability and reservation state. Overbooking is
prevented by the availability service (opening hours, lunch break, blocked
dates) together with the `reservations_no_overlapping_holds` exclusion
constraint, and booking creation runs link use, reservation creation, add-ons,
and audit writes in one transaction. Public booking creates
`confirmed` reservations. Staff create scheduled reservations and walk-ins (a
walk-in is for today, may take the hour already running, and starts as
`checked_in`). `reservation.rules.ts` holds the allowed status steps and the
overtime rule: each full overtime interval past the package length is billed.
Every staff change locks the reservation row, checks the step on the server,
and writes its audit entry in the same transaction. After closing, a daily job
takes the same no-show step for bookings still `confirmed` (see
[Automatic no-shows](#automatic-no-shows)). Catalog overtime terms are managed as a
studio-wide rule from the Packages panel and copied into reservations at
booking time. Do not permit a client to set an arbitrary status.

Admins block and unblock dates on the Blocked dates screen. Blocking a date only
stops new reservations and reschedules onto it. Confirmed reservations already
on it stay, and the screen counts them so staff can reschedule or cancel each
one. A booking sent at the same moment can still land on the date, because the
booking checks blocked dates just before it saves; the count shows it on the next
load. Unblocking deletes the row, and the audit log keeps its date and reason.
Running the seed again blocks the seeded dates again.

### Point of Sale (POS) & Billing

This subsystem owns the financial record of orders, bill totals, payment state,
and receipts. The current schema models `payments` against reservations;
orders and receipts are not part of the schema yet. Monetary values must use
integer minor units or a fixed-precision numeric type — never floating-point
values. Payment-provider responses are not authoritative until a signed webhook
is verified and recorded idempotently.

### Inventory & Supply Management

This subsystem owns catalogued stock, suppliers, receiving, adjustments, and
stock movement history. Current quantity must be derived or updated
transactionally alongside an immutable movement/audit record. Do not permit a
client to overwrite stock counts without recording the reason and actor.

### Cross-subsystem rules

- A booking, bill, or inventory record may reference another subsystem only via
  a defined database relation or domain operation; do not couple pages through
  client-side state.
- A completed payment, reservation cancellation, fulfilment, or stock
  adjustment may affect other subsystems. Define the order of operations,
  transaction boundary, retry behavior, and compensating action before coding.
- Financial and inventory changes require immutable audit data: actor, time,
  source operation, previous value where appropriate, and resulting value.
- Do not delete finalized financial, stock-movement, or audit records. Prefer
  status transitions, reversals, or correction records.

## Directory map

```text
src/
├── app/                    # App Router pages, layouts, and route handlers
│   ├── (public)/portal/    # "/portal": thin public booking portal route wrapper
│   ├── (workspace)/        # Staff workspace routes: today, reservations, payments, booking-links, packages, blocked-dates, staff, audit-log
│   ├── auth/               # Login page and auth callback
│   └── api/
│       ├── health/         # Liveness endpoint
│       ├── cron/no-shows/  # Daily job that marks missed bookings as no-shows
│       └── integrations/botcake/booking-link/ # Botcake "Book Now" booking-link endpoint
├── components/
│   ├── media/              # Shared brand and studio images
│   ├── shell/              # Workspace shell, navigation, signed-in staff, and shared screen state
│   ├── types/              # Workspace UI types
│   └── ui/                 # shadcn/ui plus generic UI primitives (Progress, QuantityStepper, dialogs, Skeleton)
├── modules/
│   ├── staff/              # Staff CRUD, Supabase Auth login, and admin screen
│   ├── customers/          # Customer CRUD and validation
│   ├── package/            # Package CRUD, rules, global overtime rule, and admin panel
│   ├── addon/              # Add-on CRUD, rules, and admin panel
│   ├── audit-log/          # Append-only repository, admin read action, and view
│   ├── availability/       # Blocked-date and held-slot availability
│   ├── blocked-dates/      # Admin screen and actions to block and unblock dates
│   ├── booking-links/      # Hashed 24-hour personal booking links, and the staff Booking links screen
│   ├── messenger/          # Messenger contacts and Botcake booking-link handling
│   ├── booking/            # Booking service, repository, rules, and the public portal
│   │   └── portal/         # Customer portal flow, loader, actions, pure helpers, and scoped styles
│   ├── payments/           # Payment recording with a locked balance check, reversals, and the Payments screen
│   └── reservations/       # Reservation reads, front desk changes, lifecycle rules, and the Today and Reservations screens
├── db/
│   ├── schemas/            # One Drizzle table file per table, plus shared enums
│   ├── schema.ts           # Compatibility barrel re-exporting ./schemas
│   ├── index.ts            # Server-only Drizzle database client
│   ├── studio-schedule.ts  # Opening hours, slots, lunch break, grace period, short notice
│   └── seed.ts, seed-data.ts, ping.ts
├── schemas/                # Zod DTO schemas for validating incoming/outgoing data
└── lib/
    ├── client.ts           # Supabase browser client
    ├── server.ts           # Supabase server client
    ├── proxy.ts            # Session-refresh and redirect helper used by src/proxy.ts
    ├── auth.ts             # requireActiveStaff() and requireAdmin()
    ├── workspace-auth.ts   # Workspace layout/root page authentication resolution
    ├── actions.ts          # ActionResult shapes and shared action error handling
    ├── public-paths.ts     # Public route allowlist used by the proxy
    ├── rate-limit.ts       # In-memory keyed rate limiter
    ├── secret-matches.ts   # Constant-time check of a shared secret
    ├── supabase-admin.ts   # Server-only Supabase Auth admin helper
    ├── format.ts, utils.ts # Formatting and class-name helpers
    └── integrations/       # Server-only external-provider configuration

docs/                       # Architecture, ERD, progress checklist, agent guidance, and prompt template
prompt/                     # Reusable prompts for AI-assisted development work
drizzle.config.ts           # Drizzle Kit configuration
```

Create feature modules and routes by subsystem as implementation proceeds.
Share only intentionally generic code (auth, UI primitives, validation helpers,
and integration infrastructure).

## Request and data flow

```mermaid
flowchart TD
    Browser[Browser] --> App[Next.js App Router]
    App --> Auth[Supabase Auth]
    App --> API[Server route or action]
    API --> Validation[Zod validation]
    API --> DB[Drizzle ORM]
    DB --> Postgres[Supabase PostgreSQL]
    API --> Storage[Supabase Storage]
    API --> Providers[Messaging / Payment / Operations providers]
    Providers --> API
    API --> Browser
```

1. The browser authenticates with the Supabase browser client using only the URL
   and publishable key.
2. Server code determines the authenticated user with the server-side Supabase
   client. Never trust a user ID, role, price, or quantity sent by the browser.
3. Zod validates client input, route parameters, webhook payloads, and provider
   responses at their server boundary.
4. Drizzle reads and writes PostgreSQL. It is server-only and uses
   `DATABASE_URL`, never a browser-visible variable.
5. Server-only provider clients execute signed payment, messaging, and other
   external requests using non-public environment variables.

## Public booking portal

The customer-facing booking portal is a public route at `/portal`, wrapped by
the thin server page in `src/app/(public)/portal/page.tsx`. The public route
allowlist in `src/lib/public-paths.ts`, consumed by `src/lib/proxy.ts`, contains
only `/portal`, `/auth/*`, `/api/health`, the exact Botcake booking-link
endpoint `/api/integrations/botcake/booking-link`, and the scheduled no-show job
`/api/cron/no-shows`, which checks its own secret. Workspace routes still
require a staff session.

The portal module in `src/modules/booking/portal/` owns the customer flow.
Reusable UI primitives stay in `src/components/ui/`, while portal-specific
steps and their scoped CSS stay in the module. The browser receives only portal view data and
public configuration (`NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` and
`NEXT_PUBLIC_MESSENGER_URL`); it must never receive database access, secret
keys, or staff records. The Leaflet map is loaded client-side only and falls
back to the studio address when no Mapbox token is configured.

**Current implementation: public booking flow complete.** A customer opens
`/portal?token=<token>`. `portal.loader.ts` (server-only) rate-limits the lookup
per IP address, resolves the token with `resolveBookingLink`, and only then
loads active packages, add-ons, and three weeks of availability through the
domain services. `portal.data.ts` maps those rows into the serializable view
model; every price in it is a whole number of centavos. A missing, malformed,
unknown, expired, revoked, or used token shows the same neutral notice. The page
sets `Referrer-Policy: no-referrer` so the token is not sent to other sites.
Start times follow the studio schedule rules (hourly, no lunch-hour start); an
extension is the next hourly start. The Custom Package hands off to Messenger
instead of submitting a quote request.

Confirming a booking calls `submitPortalBookingAction` in `portal.actions.ts`.
`portal.submit.ts` builds the request from the draft: only the customer's
choices and the token, never prices or a customer ID. The action rate-limits per
IP address, parses the request with `CreateBookingDTO`, and calls
`createBooking`, which reads the customer from the token and every price from
the database. The done screen shows the reservation codes and the total the
server computed. The action never logs its input, which holds the token and
the customer's email.

The rate limiter in `src/lib/rate-limit.ts` keeps counts in server memory, so
each server instance counts separately. It slows down guessing; a shared store
is needed for a hard limit. It keys on the first `X-Forwarded-For` address, so
it relies on the host (such as Vercel) overwriting that header. When it tracks
10,000 addresses at once it refuses new ones until windows expire.

Booking links belong to either an existing customer or an unbooked Messenger
contact. `POST /api/integrations/botcake/booking-link` is called by Botcake's
**Book Now** flow with the page-scoped PSID, the contact's display name, and the
`x-automation-secret` header. It upserts a row in `messenger_contacts`, issues a
link through `issueBookingLink` for the linked customer or the contact, and
returns `bookingUrl` and `expiresAt`. The route verifies the secret in constant
time, validates the payload with Zod, and rate-limits per IP and PSID. A display
name that still holds an unfilled Botcake code, such as `{{user_full_name}}`,
counts as no name: a name already saved is kept, and a contact with none is
asked for one at the confirm step. A PSID that still holds a code, such as
`{{psid}}`, is refused with a 400 and no link, because everyone sent that way
would share one contact.

Issuing a link does not revoke the owner's earlier open links. Botcake fills its
reply from a saved custom field, so a reply can carry the previous link, and a
customer may open any of several "Book Now" replies. The first link used for a
booking revokes the rest in the same transaction. In the Botcake flow, the reply
must be sent only after the API response is saved to that field; otherwise a
first-time contact gets a reply with no link.

A contact link opens the portal with no customer yet. The confirm step collects
name and email only (mobile is optional on `customers`); `createBooking`
creates the customer and links the Messenger contact inside the same
transaction that marks the link used and creates the reservations.

Staff create links for existing customers on the **Booking links** screen
(`/booking-links`). `createCustomerBookingLinkAction` requires an active staff
session, issues the link through `issueBookingLink` with that staff member as
its creator, and returns the URL once for staff to copy and send. It needs
`APP_URL`, like the Botcake endpoint. The link and its audit entry are written
in one transaction, and the entry holds the customer ID and expiry, never the
token or its hash.

**Known limits.** The add-on picker books one unit of each add-on. For a
customer-based link, the booking still uses the customer's name on file; the
submitted name is used only when creating a customer for a Messenger contact.
The app does not send staff-created links; staff copy and send them themselves.

## Current implementation state

The Drizzle schema in `src/db/schemas/` is implemented across migrations
`0000`–`0010`. It includes `staff` (linked to Supabase Auth), `customers`,
`packages`, `addons`, `reservations`, `reservation_addons`, `payments`,
`payment_reversals`, `audit_logs`, `blocked_dates`, `booking_links`, and `messenger_contacts`.
Constraints enforce quote-only package terms, included pax bounds, a single
booking-link owner, and non-overlapping held reservations.

Server modules exist for staff (CRUD and Auth login), customers, packages,
add-ons, audit-log writes/reads, availability, booking links, booking creation,
reservation reads, and Messenger booking links. Their mutation paths write
audit logs in the same transaction, and sign-in records login and failed-login
events. Staff can create reservations,
check in, start and complete sessions, reschedule, cancel, mark no-shows, change
add-ons, and record payments. A payment needs a completed session, cannot exceed
the balance, must match the balance staff saw (so a retry cannot save it twice),
and is checked while the reservation row is locked.

Recorded payments are never edited or deleted. An admin corrects a wrong payment
by reversing it with a reason, which adds a row to `payment_reversals` and an
audit entry in one transaction while the reservation row is locked. A reversal
covers the full amount, happens once per payment (`payment_id` is unique), and
cannot be undone. Reversed payments stay on the Payments screen but do not count
toward the balance, the payment status, today's collected total, or the receipt.
A reversal fixes the record only: it moves no money. The right payment, recorded
afterwards, gets the date it is recorded, not the date the money came in, so it
counts in that day's collected total. Reversals being admin-only
is an assumption until OH MEDIA confirms it; the check is in
`reversePaymentAction`.

The workspace layout and root page enforce an active staff session on the
server. Every workspace screen calls
server actions and reads Drizzle data. Today and Reservations share one
reservation panel for all reservation actions, and Today reloads every minute so
new Messenger bookings appear. `useFrontDesk` holds only what screens share: the
signed-in staff member, the selected reservation, the booking dialog, and the
notification.

RLS is enabled with no policies on every table. The publishable key and signed-in
users therefore cannot read or change any row through the Supabase Data API,
while server code uses Drizzle as the table owner, which RLS does not restrict.
`SUPABASE_SECRET_KEY` bypasses RLS, so it stays server-only. `DATABASE_URL` must
connect as the role that owns the tables (the role that ran the migrations); any
other role without `BYPASSRLS` sees no rows. Reviewed RLS and Storage policies
are still required before any client-side Supabase data access is enabled. A new
table must call `.enableRLS()`; a schema test checks this.

`updated_at` currently has a default for inserts only. No update trigger is
applied; application update paths must set it explicitly.

## Authentication and access model

Supabase Auth owns credentials and sessions; passwords are never stored in
application tables. Each staff account links to its Auth user through
`staff.auth_user_id`, and server authorization resolves the current Auth claim
to that staff row to check `is_active` and `role`. Staff Auth users are created
through the server-only Admin API using `SUPABASE_SECRET_KEY`; the seed script
uses the same Admin API with `SEEDED_USER_PASSWORD`.

The public `/portal` route is allowed through the proxy without a Supabase
session. It is a customer-facing entry point, not a staff role, and must not be
given access to workspace data or privileged server helpers.

Workspace pages resolve the active staff account on the server through
`resolveWorkspaceAuth()` and `requireActiveStaff()`. Server actions check
`requireActiveStaff()` for staff reads/updates and `requireAdmin()` for staff
account management, package/add-on management, blocked dates, payment reversals,
and audit-log reads. Client-side role checks only control navigation and are
never authorization.

No table has a Row Level Security policy yet, so client-side Supabase data
access is closed. Add reviewed policies before opening it. Policies must reflect
the actual business role and ownership/tenant model. A policy for an update must
include both `USING` and `WITH CHECK` predicates. Treat Storage object paths and
operational documents as user data and apply equivalent access controls to
Storage policies.

## Automatic no-shows

`vercel.json` holds one Vercel Schedule, `closing-no-shows`, which sends
`POST /api/cron/no-shows` every day around 9:00 PM Asia/Manila. That is 3 hours
after closing, so staff can first check in bookings they forgot, because a
no-show cannot be undone or paid. The route checks
`Authorization: Bearer <CRON_SECRET>` in constant time. Without a
`CRON_SECRET` of 16 or more characters it answers 503 and changes nothing, so
the job stays off until the secret is set and the app is redeployed. Vercel
Schedules is in beta, so check its docs if the job stops running.

`markClosingNoShows()` finds reservations still `confirmed` that started before
the last closing time that has passed. It covers the last 7 days, because Vercel
does not retry a failed run and can miss one; older bookings are left alone. It
skips dates in `blocked_dates`. It also skips a booking whose customer was
checked in for another booking that day, such as the first half of an extension;
staff settle that one by hand. Staff must check in the original
booking: one held under a separate customer record does not protect it, even with
the same name.

Each reservation goes through the same locked `mark_no_show` step staff use, in
its own transaction with its audit entry, whose `staff_id` is null and shows as
System. Vercel can also run a schedule twice. A second run finds nothing left to
change, and a reservation that staff checked in or moved in the meantime is
skipped.

A no-show is final, so staff take a new reservation for a customer who comes
back later.

## Supabase client convention

Use `src/lib/client.ts` for browser components and `src/lib/server.ts` for
server components, route handlers, and server actions. `src/lib/proxy.ts`
holds the session refresh and redirect logic called by `src/proxy.ts`, and
`src/lib/supabase-admin.ts` is the server-only Admin API helper for staff Auth
users. Do not import `supabase-admin` from client components.

## Integration boundary

`src/lib/integrations/contracts.ts` resolves typed, server-only provider
configuration. The Botcake booking-link endpoint is implemented and uses the
contract to read the automation secret and app URL; the outbound provider
clients for payments and Contavo are not built yet. Provider-specific clients
should live beside the contracts and expose narrow domain operations (for
example, `createPayment`, `verifyPaymentWebhook`, or
`sendReservationNotification`). Route handlers must validate webhook signatures
against raw request bodies, make idempotency explicit, and avoid persisting
provider secrets or raw sensitive payloads.
