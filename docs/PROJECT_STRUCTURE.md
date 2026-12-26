# Project Structure Guide

This guide explains what each folder in the repository is for and how the parts connect. It is written for anyone browsing the code for the first time, including our instructor. For the design rules behind it, see [ARCHITECTURE.md](ARCHITECTURE.md).

> **Current stage:** the schema and migrations, staff login, the workspace shell, and the domain modules for staff, customers, packages, add-ons, availability, booking links, booking creation, reservations, payments, audit logging, and Messenger booking links are in place. The public customer booking portal is fully wired: it validates a personal booking link, loads real packages, add-ons, and availability, and submits bookings with server-side pricing. Every staff workspace screen reads and writes server data, including walk-ins, check-in, the session timer with overtime, rescheduling, and payments. A daily job marks missed bookings as no-shows after closing.

## The big picture

The Self Portrait Studio System is a web app for **OH MEDIA Studio**, a self-portrait photography studio. The current schema covers three areas:

| Area | What it handles | Database tables |
| --- | --- | --- |
| Booking & Reservation | Packages, add-ons, bookings, time slots, customers | `customers`, `packages`, `addons`, `reservations`, `reservation_addons`, `blocked_dates`, `booking_links`, `messenger_contacts` |
| Staff & access | Staff and admin accounts linked to Supabase Auth | `staff` |
| Billing | Payments recorded against reservations | `payments`, `payment_reversals` |
| Oversight | Append-only history of data changes and logins | `audit_logs` |

The POS orders/receipts and inventory/supply tables from the original subsystem plan are not part of the current schema yet. Staff record payments, and admins reverse wrong ones, through `src/modules/payments/`.

It is one **Next.js** app. Pages and server code live in the same project. Supabase provides the database, login, and file storage.

```text
 Browser  ->  src/proxy.ts (refresh login session)  ->  Next.js page or route (src/app)
                                                            │
                                     ┌──────────────────────┼──────────────────────┐
                                     ▼                      ▼                      ▼
                             Supabase Auth           Drizzle ORM (src/db)    Outside services
                             (src/lib clients)       -> Supabase PostgreSQL  (Botcake, payments, Contavo)
```

| Part | Technology | Job |
| --- | --- | --- |
| Pages and UI | Next.js 16 App Router, Tailwind CSS, shadcn/ui | What the user sees |
| Login | Supabase Auth | User accounts and sessions |
| Database | Supabase PostgreSQL | Stores all records |
| Database access | Drizzle ORM + postgres.js | Typed tables and queries |
| Validation | Zod | Checks incoming data against operation-specific DTO schemas |
| Outside services | Botcake, a payment service, Contavo | Messaging (Botcake booking links are live), payments and operations (planned) |
| Tests | Vitest | Automated checks |

## Folder map

```text
self-portrait-studio-system/
├── .github/workflows/ci.yml   # GitHub Actions: install, lint, tests, and build on pushes and pull requests
├── src/                       # All application code (see below)
├── drizzle/                   # DATABASE MIGRATIONS
│   ├── 0000_open_prodigy.sql  # Initial tables, enums, indexes, and foreign keys
│   ├── 0001_small_jack_power.sql # Staff password column (later replaced)
│   ├── 0002_swift_luckman.sql # Staff Auth user link, drops password column
│   ├── 0003_luxuriant_magdalene.sql # Quote-only packages and terms check constraint
│   ├── 0004_booking_availability.sql # Blocked dates, included pax, RLS on blocked_dates
│   ├── 0005_backfill_included_pax.sql # Backfills included pax for seeded packages
│   ├── 0006_reservation_hold_overlap.sql # Exclusion constraint: no overlapping held slots
│   ├── 0007_booking_links.sql # Hashed-token booking links with RLS enabled
│   ├── 0008_hesitant_johnny_blaze.sql # Messenger contacts, nullable customer mobile, link ownership check
│   ├── 0009_enable_rls_remaining_tables.sql # RLS on the eight tables that did not have it
│   ├── 0010_payment_reversals.sql # Payment reversals with RLS enabled
│   └── meta/                  # Drizzle's record of migration history. Do not edit by hand.
├── docs/
│   ├── README.md              # Index of the documents in this folder
│   ├── ARCHITECTURE.md        # Subsystem boundaries, security rules, and data flow
│   ├── AGENT_INSTRUCTIONS.md  # Coding rules for contributors and AI assistants
│   ├── IMPLEMENTATION_PHASES.md # Progress checklist by entity and phase
│   ├── STUDIO-BOOKING-SYSTEM-ERD.md # Source of truth for the data model and business rules
│   ├── PROMPT_TEMPLATE.md     # Link to the prompt library
│   └── PROJECT_STRUCTURE.md   # This guide
├── prompt/                    # Reusable AI prompts for features, bug fixes, migrations, reviews, and UI work
├── public/                    # Files served as-is (icons)
├── .agents/, .claude/, agent/ # Supabase and Postgres best-practice "skills" for AI coding tools. Not part of the app.
├── skills-lock.json           # Versions of those AI skills
├── .env.example               # Required settings with no real values. Copy to .env.local.
├── components.json            # shadcn/ui settings (where UI components are added)
├── drizzle.config.ts          # Tells Drizzle where the schema is and which database to use
├── eslint.config.mjs          # Lint rules (npm run lint)
├── next.config.ts             # Next.js settings
├── postcss.config.mjs         # Tailwind CSS build setting
├── tsconfig.json              # TypeScript settings and the @/ import shortcut for src/
├── vercel.json                # Vercel schedules, such as the daily no-show job
├── vitest.config.ts           # Test runner settings
├── AGENTS.md, CLAUDE.md       # Rules for AI coding assistants used on this project
└── README.md                  # Setup, environment variables, security rules, and team workflow
```

## Inside `src/`

```text
src/
├── proxy.ts                   # Runs before requests, refreshes staff sessions, and enforces the public-path allowlist
│                              # (Next.js 16 calls this file "proxy"; older versions called it "middleware")
│
├── app/                       # PAGES AND ROUTES. Each folder is a URL.
│   ├── layout.tsx             # The outer frame of every page (fonts, global styles)
│   ├── page.tsx               # "/" sends signed-in staff to /today, others to /auth/login
│   ├── globals.css            # Tailwind and theme colors
│   ├── (public)/
│   │   └── portal/page.tsx    # "/portal": public customer portal, a thin wrapper around PortalView
│   ├── (workspace)/           # Staff workspace, protected by layout.tsx
│   │   ├── layout.tsx         # Server auth check (active staff) and FrontDeskShell wrapper
│   │   ├── today/page.tsx     # "/today": today's schedule and what to do next
│   │   ├── reservations/page.tsx # "/reservations": every reservation, with the same reservation panel as Today
│   │   ├── payments/page.tsx  # "/payments": balances to collect and recorded payments
│   │   ├── booking-links/page.tsx # "/booking-links": create a booking link for an existing customer
│   │   ├── packages/page.tsx  # "/packages": admin packages and add-ons, wired to server actions
│   │   ├── blocked-dates/page.tsx # "/blocked-dates": admin dates the studio is closed
│   │   ├── staff/page.tsx     # "/staff": admin staff accounts, wired to server actions
│   │   └── audit-log/page.tsx # "/audit-log": admin audit log, wired to server action
│   ├── auth/
│   │   ├── layout.tsx         # Centered layout for the sign-in screens
│   │   ├── login/page.tsx     # "/auth/login": email and password sign-in
│   │   └── callback/route.ts  # "/auth/callback": Supabase sends users here after an email link, to start their session
│   └── api/
│       ├── health/route.ts    # GET /api/health -> { status: "ok" }. Used to check the app is running.
│       ├── cron/no-shows/route.ts # Daily no-show job. The schedule is in vercel.json; needs CRON_SECRET.
│       └── integrations/botcake/booking-link/route.ts # Botcake "Book Now" endpoint: issues a portal link for a Messenger contact.
│
├── modules/
│   ├── staff/                 # STAFF ACCOUNTS AND LOGIN
│   │   ├── staff.repository.ts    # Drizzle CRUD with transactional audit writes
│   │   ├── staff.service.ts       # Validation, last-active-admin protection, Auth admin sync
│   │   ├── staff.actions.ts       # Admin-only staff server actions
│   │   ├── staff.auth.actions.ts  # Sign-in/sign-out actions and login audit logging
│   │   └── components/            # Login screen and StaffAccountsView
│   ├── customers/             # Customer repository, service, actions (no admin screen yet)
│   ├── package/               # Package repository/service/rules/actions, editor/overtime modals, and admin panel
│   ├── addon/                 # Add-on repository/service/rules/actions and admin panel
│   ├── audit-log/             # Append-only repository, admin-only read action, AuditLogView
│   ├── availability/          # Availability service/repository using blocked dates and held slots
│   ├── blocked-dates/         # Blocked dates repository, service, admin-only actions, and BlockedDatesView
│   ├── booking-links/         # Hashed 24-hour personal booking links, and the staff Booking links screen
│   ├── messenger/             # Messenger contacts and Botcake booking-link service
│   ├── booking/               # BOOKING DOMAIN AND PUBLIC PORTAL ("/portal?token=...")
│   │   ├── booking.service.ts # Server-only booking creation and pricing
│   │   ├── booking.repository.ts # Transactional reservation/customer/link updates + audit logs
│   │   ├── booking.terms.ts   # Package checks, pricing, and reservation codes shared by the portal and front desk
│   │   ├── booking.rules.ts   # Shared guest, backdrop, and pricing helpers
│   │   └── portal/            # PUBLIC BOOKING PORTAL
│   │       ├── portal.types.ts    # Portal view models and draft types (money in centavos)
│   │       ├── portal.loader.ts   # Server-only: rate-limits, resolves the token, loads catalog and availability
│   │       ├── portal.data.ts     # Pure mapping from catalog rows and availability to view models
│   │       ├── portal.actions.ts  # Public booking submit: rate limit, Zod parse, createBooking
│   │       ├── portal.submit.ts   # Builds the booking request from the draft (choices only)
│   │       ├── portal.flow.ts     # Pure reducer for step and draft state
│   │       ├── portal.pricing.ts  # Display-price and validation helpers
│   │       ├── portal.schedule.ts # Slot, date, availability, and extension helpers
│   │       ├── portal.module.css  # Scoped portal styles
│   │       └── components/        # PortalView, PortalFlow, step components, shared portal UI
│   ├── payments/              # Payment recording (locked balance check), reversals, and the Payments screen
│   └── reservations/          # Reservation reads, front desk changes, reservation.rules.ts, and the Today/Reservations screens
│
├── db/                        # DATABASE
│   ├── schemas/               # One Drizzle table file per table, plus shared enums
│   │   ├── enums.ts           # reservation_status, payment_method, staff_role, audit_action
│   │   ├── addons.ts, audit-logs.ts, blocked-dates.ts, booking-links.ts,
│   │   ├── customers.ts, messenger-contacts.ts, packages.ts, payments.ts, payment-reversals.ts,
│   │   ├── reservation-addons.ts, reservations.ts, staff.ts
│   │   └── index.ts           # Re-exports every table and enum
│   ├── schema.ts              # Compatibility barrel: re-exports ./schemas
│   ├── index.ts               # The one Drizzle database client (server only, reads DATABASE_URL)
│   ├── seed.ts / seed-data.ts # Idempotent demo data and Supabase Auth staff creation
│   ├── studio-schedule.ts     # Opening hours, hourly slots, lunch break, blocked dates, grace period
│   └── ping.ts                # Database connection check used by instrumentation
│
├── schemas/                   # Zod DTOs for input/output validation, one file per entity/topic
│   ├── shared.ts              # Shared primitives (uuid, email, phone, timezone timestamp, money)
│   ├── booking.ts, messenger.ts, ...
│   └── index.ts               # Re-exports all DTO schemas
│
├── lib/                       # Shared helpers
│   ├── client.ts              # Supabase client for the browser (used by the login page)
│   ├── server.ts              # Supabase client for server code (reads the login cookie)
│   ├── proxy.ts               # updateSession(): session refresh and redirect logic used by src/proxy.ts
│   ├── auth.ts                # requireActiveStaff() / requireAdmin() server authorization
│   ├── workspace-auth.ts      # Resolves workspace authentication for layouts and the root page
│   ├── actions.ts             # ActionResult shapes, ActionError, and DB error helpers
│   ├── format.ts              # Shared date, time, money, and status label formatting
│   ├── public-paths.ts        # Allowlist for public routes such as /portal and /api/health
│   ├── rate-limit.ts          # In-memory keyed rate limiter for public endpoints
│   ├── secret-matches.ts      # Constant-time check of a shared secret
│   ├── supabase-admin.ts      # Server-only Supabase Auth admin calls for staff accounts
│   ├── utils.ts               # cn() helper for combining CSS class names
│   └── integrations/
│       └── contracts.ts       # Reads the URL and API key for Botcake, the payment service, and Contavo (server only)
│
├── components/
│   ├── media/                 # Logo, studio portraits, and other shared images
│   ├── shell/                 # FrontDeskShell, WorkspaceBar (teal top bar), page header, navigation, useFrontDesk shared state
│   │                          # Look: Montserrat headings, Hanken Grotesk text, brand teal; backdrop colours mark reservations
│   ├── types/                 # Workspace UI types (reservations, currency, status, panels)
│   └── ui/                    # Reusable UI: Button, BrandLogo, Progress, QuantityStepper, ConfirmDialog, Skeleton, and others
│
└── __tests__/                 # Vitest tests
    ├── db/                    # Schema, seed, schedule, instrumentation tests
    ├── lib/                   # Auth, public paths, rate limiter, integration contract tests
    ├── schemas/               # DTO validation tests
    ├── api/                   # Botcake booking-link route tests
    └── modules/               # Staff, customers, package, addon, audit-log, availability,
                               # booking, reservation, booking-links, messenger, and portal tests
```

## How the database schema is organized

- **Tables and enums** live in `src/db/schemas/`, one file per table. Shared enums are in `enums.ts`, and `src/db/schemas/index.ts` re-exports everything. `src/db/schema.ts` remains as a compatibility barrel for older imports.
- **Zod DTOs** live separately in `src/schemas/`, one file per entity or topic. They are not derived from the tables; they define the input and output rules for operations.
- **Migrations** are generated into `drizzle/` with `npm run db:generate` and applied with `npm run db:migrate`. Hand-written SQL (the hold-overlap exclusion constraint and the seed backfill) lives in migrations `0005` and `0006`.
- **RLS status:** every table has RLS enabled with no policies, so the publishable key and signed-in users cannot read or modify any row through the Supabase Data API while the server uses Drizzle as the table owner. Reviewed RLS policies are still needed before any client-side Supabase access is enabled.
- **`updated_at`** has an insert default only. No update trigger is applied yet, so application update paths must set it explicitly.

## Current screen wiring

| Screen | Source of data | Notes |
| --- | --- | --- |
| `/packages` (Packages and add-ons) | Server actions to Drizzle | Admin-only packages and add-ons panels with create/edit modals, deactivate/reactivate controls, and studio-wide overtime rule editor |
| `/staff` (Staff accounts) | Server actions to Drizzle | Admin-only list, deactivate/reactivate |
| `/audit-log` | Server action to Drizzle | Admin-only paginated read of audit entries |
| `/reservations` | Server actions to Drizzle | Active-staff reservation list with client-side filtering and pagination, plus the shared reservation panel for every change |
| `/today`, `/payments` | `getTodayReservationsAction`, `getReservationsAction`, `recordPaymentAction`, `reversePaymentAction` (admin only) | Live data; every change is checked and audited on the server |
| `/booking-links` | `getAllCustomersAction`, `createCustomerBookingLinkAction` | Active-staff customer search; creates a link that staff copy and send themselves |
| `/portal?token=...` | Server loader + booking action | Real booking-link validation, catalog, availability, and booking creation |

## Follow one action: signing in

1. The user opens `/auth/login`. `src/proxy.ts` runs first and refreshes any existing session; unauthenticated requests to non-public paths are redirected to login.
2. The login form calls `signInStaffAction` in `src/modules/staff/staff.auth.actions.ts`, which sends the email and password to Supabase Auth using the server client in `src/lib/server.ts`.
3. Supabase checks the password and sets a session cookie. The action verifies the linked active `staff` row and records the login or failed login in `audit_logs`.
4. On later requests, `src/proxy.ts` refreshes the session, and the workspace layout in `src/app/(workspace)/layout.tsx` calls `resolveWorkspaceAuth()`. That uses `requireActiveStaff()` in `src/lib/auth.ts` to resolve the Auth claim to an active `staff` row through `staff.auth_user_id`.
5. Workspace server actions call `requireActiveStaff()` or `requireAdmin()` before reading or mutating data through Drizzle. The role in `useFrontDesk` comes from the session but only hides or shows navigation; it is not authorization.

Staff sign-in accounts are created and updated through the server-only Admin API helper in `src/lib/supabase-admin.ts`, which requires `SUPABASE_SECRET_KEY`. The password is passed to Supabase Auth and is never stored in a database table. Signing out writes a `logout` audit entry before the session is cleared.

## Follow one action: opening the booking portal

1. The customer opens `/portal?token=...`. `src/proxy.ts` sees that the path is in the public allowlist from `src/lib/public-paths.ts`, so no staff session is required.
2. `src/app/(public)/portal/page.tsx` is a thin wrapper that sets no-referrer metadata and renders `PortalView` from `src/modules/booking/portal/components/`.
3. `portal.loader.ts` rate-limits lookups, calls `resolveBookingLink(token)`, and only for a valid, unexpired, unused, unrevoked link loads active packages, add-ons, and three weeks of availability through the domain services. Invalid tokens all show the same neutral notice.
4. `PortalFlow` uses the pure reducer in `portal.flow.ts` to move through Link Check, package/schedule selection, confirmation, and success. Portal-specific components stay under `src/modules/booking/portal/components/`; generic UI primitives stay in `src/components/ui/`.
5. Confirming calls `submitPortalBookingAction` in `portal.actions.ts`. It rate-limits per IP address, validates the choices with `CreateBookingDTO`, and calls `createBooking` in `booking.service.ts`. The booking service reads the customer from the link and prices/times from the database, then `booking.repository.ts` creates the reservations, add-ons, and audit entries, links a Messenger contact's new customer, and marks the link used in one transaction.
6. The map is loaded only on the client. It uses `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` when present and otherwise shows the studio-address fallback. Choosing the Custom Package opens the Messenger link from `NEXT_PUBLIC_MESSENGER_URL`; it does not enter the fixed-price confirmation flow.

## Follow one action: issuing a Messenger booking link

1. Botcake calls `POST /api/integrations/botcake/booking-link` with the `x-automation-secret` header and a payload containing the Messenger PSID and optional display name.
2. The route checks the secret in constant time, rate-limits per IP and PSID, and validates the payload with `BotcakeBookingLinkRequestDTO`.
3. `issueMessengerBookingLink` upserts a row in `messenger_contacts` and issues a fresh 24-hour personal link for the linked customer or the Messenger contact through `issueBookingLink`. Earlier open links keep working; the first one used for a booking revokes the rest.
4. Only the token hash is stored in `booking_links`. The raw token is returned once inside `bookingUrl` (`APP_URL/portal?token=...`) with `expiresAt`.

## Where to find things

| I want to see... | Look in |
| --- | --- |
| The system's purpose and rules | `README.md` and `docs/ARCHITECTURE.md` |
| The data model and business rules | `docs/STUDIO-BOOKING-SYSTEM-ERD.md` and `GLOSSARY.md` |
| Progress by phase | `docs/IMPLEMENTATION_PHASES.md` |
| The database tables | `src/db/schemas/` |
| Database migrations | `drizzle/` |
| Zod input/output schemas | `src/schemas/` |
| The login flow and workspace auth | `src/app/auth/`, `src/proxy.ts`, `src/lib/auth.ts`, `src/lib/workspace-auth.ts` |
| The public booking portal | `src/app/(public)/portal/page.tsx` and `src/modules/booking/portal/` |
| Booking creation and pricing | `src/modules/booking/` |
| Availability and blocked dates | `src/modules/availability/`, `src/modules/blocked-dates/`, and `src/db/studio-schedule.ts` |
| Personal booking links | `src/modules/booking-links/` |
| Botcake booking-link integration | `src/app/api/integrations/botcake/booking-link/route.ts` and `src/modules/messenger/` |
| Admin packages, add-ons, blocked dates, staff, and audit screens | `src/app/(workspace)/`, `src/modules/package/`, `src/modules/addon/`, `src/modules/blocked-dates/`, `src/modules/staff/`, `src/modules/audit-log/` |
| Reservations, sessions, and payments | `src/modules/reservations/`, `src/modules/payments/` |
| Supabase connection code | `src/lib/client.ts`, `src/lib/server.ts`, `src/lib/supabase-admin.ts` |
| Outside service settings | `src/lib/integrations/contracts.ts` |
| Tests | `src/__tests__/` |
| Automated checks on GitHub | `.github/workflows/ci.yml` |

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app at `http://localhost:3000` |
| `npm run lint` | Check code style |
| `npm run test:run` | Run the tests once |
| `npm run build` | Build for production (also checks TypeScript) |
| `npm run db:generate` | Create a migration from changes in `src/db/schemas/` |
| `npm run db:migrate` | Apply migrations to the database in `DATABASE_URL` |
| `npm run db:seed` | Insert idempotent demo data using `DATABASE_URL` |
| `npm run db:studio` | Browse the database in Drizzle Studio |
