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

This subsystem owns availability and reservation state. Future data models
should make overbooking impossible through database constraints or a
transactional availability workflow. Reservation status transitions must be
validated; do not permit a client to set an arbitrary status.

### Point of Sale (POS) & Billing

This subsystem owns the financial record of orders, bill totals, payment state,
and receipts. Monetary values must use integer minor units or a fixed-precision
numeric type — never floating-point values. Payment-provider responses are not
authoritative until a signed webhook is verified and recorded idempotently.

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
│   ├── (public)/portal/     # "/portal": thin public booking portal route wrapper
│   └── api/health/          # Liveness endpoint
├── components/
│   ├── media/               # Shared brand and studio images
│   └── ui/                  # shadcn/ui plus generic UI primitives (Progress, QuantityStepper, dialogs)
├── modules/
│   └── booking/             # Booking service, repository, rules, and the public portal
│       └── portal/          # Customer portal flow, pure helpers, and scoped styles
├── db/
│   ├── schema.ts            # Drizzle table, enum, and Zod schema definitions
│   └── index.ts             # Server-only Drizzle database client
└── lib/
    ├── client.ts            # Supabase browser client from the Supabase block
    ├── server.ts            # Supabase server client from the Supabase block
    ├── middleware.ts        # Session-refresh helper from the Supabase block
    ├── public-paths.ts      # Public route allowlist used by the proxy
    ├── supabase/            # Existing Supabase client helpers
    └── integrations/        # Server-only external-provider configuration

docs/                       # Architecture, agent guidance, and prompt template
prompt/                     # Reusable prompts for AI-assisted development work
drizzle.config.ts            # Drizzle Kit configuration
```

Create feature modules and routes by subsystem as implementation begins. Share
only intentionally generic code (auth, UI primitives, validation helpers, and
integration infrastructure).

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
only `/portal`, `/auth/*`, `/api/health`, and the exact Botcake booking-link
endpoint `/api/integrations/botcake/booking-link`. Workspace routes still
require a staff session.

The portal module in `src/modules/booking/portal/` owns the customer flow.
Reusable UI primitives stay in `src/components/ui/`, while portal-specific
steps and their scoped CSS stay in the module. The browser receives only portal view data and
public configuration (`NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` and
`NEXT_PUBLIC_MESSENGER_URL`); it must never receive database access, secret
keys, or staff records. The Leaflet map is loaded client-side only and falls
back to the studio address when no Mapbox token is configured.

**Current implementation: Phase 2, data loading.** A customer opens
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
time, validates the payload with Zod, and rate-limits per IP and PSID.

A contact link opens the portal with no customer yet. The confirm step collects
name and email only (mobile is optional on `customers`); `createBooking`
creates the customer and links the Messenger contact inside the same
transaction that marks the link used and creates the reservations.

**Known limits.** The add-on picker books one unit of each add-on. For a
customer-based link, the booking still uses the customer's name on file; the
submitted name is used only when creating a customer for a Messenger contact.

## Current implementation state

The current Drizzle schema is an initial bootstrap and contains `profiles` plus
portrait-oriented `portraits` records. It **does not yet model** the three
business subsystems. Before implementing subsystem features, replace or migrate
that placeholder schema into reviewed domain tables, constraints, indexes, RLS
policies, and audit structures. Do not adapt the `portraits` table to represent
reservations, bills, or inventory.

`updated_at` currently has a default for inserts only. Add a database trigger or
set it in each update path before relying on it as a last-modified timestamp.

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

The initial schema defines tables only; migrations and Row Level Security
policies must be added before client-side access is enabled. Policies must
reflect the actual business role and ownership/tenant model. A policy for an
update must include both `USING` and `WITH CHECK` predicates. Treat Storage
object paths and operational documents as user data and apply equivalent access
controls to Storage policies.

## Supabase client convention

The Supabase shadcn block provides `src/lib/client.ts`, `src/lib/server.ts`,
and `src/lib/middleware.ts`; prefer these helpers in new routes and components.
`src/lib/supabase/` contains existing equivalent helpers from the initial
scaffold. Do not mix both patterns in one feature. Consolidate callers onto one
set before removing the unused set.

## Integration boundary

`src/lib/integrations/contracts.ts` only resolves typed configuration today.
Provider-specific clients should live beside it and expose narrow domain
operations (for example, `createPayment`, `verifyPaymentWebhook`, or
`sendReservationNotification`). Route handlers must validate webhook signatures
against raw request bodies, make idempotency explicit, and avoid persisting
provider secrets or raw sensitive payloads.
