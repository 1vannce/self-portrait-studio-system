# Self Portrait Studio

A Next.js booking and studio operations application for OH MEDIA Studio.
Customers book a session package and optional add-ons. Staff check customers
in, run the session timer, and record payments after the session. Admins manage
packages and add-ons, and every data change is written to an audit log.

> **Project architecture:** [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) explains every folder in plain language, with comments, a request walkthrough, and a "where to find things" table.

> **Project background:** OH MEDIA Studio is a self-portrait photography studio that
> provides customers with studio sessions and related photography services. The studio
> manages customer bookings, schedules, sessions, and payments as part of its
> daily operations.
> The Self-Portrait Studio System organizes the studio's booking, session, and
> payment processes in one system to reduce manual work, improve information
> tracking, and support better business workflow.

> **Project status:** the database schema and migrations, staff login, and the
> workspace shell are in place. The public customer booking portal is complete:
> it validates personal booking links, loads real packages, add-ons, and
> availability, and submits bookings with server-side pricing. The Botcake
> booking-link endpoint issues portal links for Messenger contacts, and staff
> create links for existing customers. Every staff workspace screen reads and
> writes server data: reservations and walk-ins,
> check-in, the session timer with overtime, rescheduling, payments, packages,
> add-ons, staff accounts, and the audit log. A daily job marks missed bookings
> as no-shows after closing once `CRON_SECRET` is set.

## Table of contents

- [Technology](#technology)
- [What the system covers](#what-the-system-covers)
- [Architecture and documentation](#architecture-and-documentation)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Daily development](#daily-development)
- [Database workflow](#database-workflow)
- [Repository layout](#repository-layout)
- [Security and data handling](#security-and-data-handling)
- [External integrations](#external-integrations)
- [Team workflow](#team-workflow)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)

## Technology

| Area           | Technology                        | Role                                                               |
| -------------- | --------------------------------- | ------------------------------------------------------------------ |
| Application    | Next.js 16, React 19, TypeScript  | App Router UI, route handlers, and server-side application layer   |
| Styling        | Tailwind CSS 4, shadcn/ui         | Design tokens, utility styling, and reusable UI primitives         |
| Authentication | Supabase Auth                     | User identity and session management                               |
| Database       | Supabase PostgreSQL               | Persistent application data and access control                     |
| Data access    | Drizzle ORM, postgres.js          | Typed schema, queries, and migrations                              |
| Validation     | Zod, drizzle-zod                  | Runtime validation for external input and database-derived schemas |
| File storage   | Supabase Storage                  | Restricted operational documents and assets                        |
| Providers      | Botcake, payment service, Contavo | Future messaging, payments, and operational workflows              |
| Deployment     | AWS (planned)                     | Runtime hosting and operations                                     |

## What the system covers

The source of truth for the data model and business rules is
[docs/STUDIO-BOOKING-SYSTEM-ERD.md](./docs/STUDIO-BOOKING-SYSTEM-ERD.md).
Read it before changing a table, status, or rule. In short:

### Tables

| Table                | Purpose                                        |
| -------------------- | ---------------------------------------------- |
| `customers`          | Contact details for booking and photo delivery |
| `packages`           | Session packages managed by admins             |
| `addons`             | Extra items and their descriptions             |
| `reservations`       | One booking and its session timer              |
| `reservation_addons` | Add-ons attached to a booking                  |
| `payments`           | Payments recorded by staff after the session   |
| `payment_reversals`  | Payments an admin marked as recorded by mistake |
| `staff`              | Staff and admin accounts                       |
| `audit_logs`         | Append-only history of data changes and logins |
| `blocked_dates`      | Dates the studio is closed (no slots can start) |
| `booking_links`      | Personal hashed-token links that open the portal |
| `messenger_contacts` | Messenger PSIDs linked to customers after booking |

### Booking statuses

`confirmed` → `checked_in` → `in_session` → `completed`. A `confirmed` booking
can also become `cancelled`, or `no_show` when staff mark that the customer did
not arrive (from 10 minutes after the start time) or when the daily job runs
after closing. A `checked_in` booking can
still be `cancelled`. A guest more than 10 minutes late may be moved to the next open slot
and stays `confirmed`.

### Key rules

- Booking is free. Customers pay after the session, by `cash` or `qrph`, and one
  reservation can have many payments.
- Payment status (`unpaid`, `partial`, `paid`) is computed from the balance, not
  stored.
- A wrong payment is never edited or deleted. An admin reverses it with a reason,
  and the right payment is recorded as a new one.
- Package price, session length, and overtime terms are copied into each
  reservation at booking time, and each add-on's unit price is copied into the
  reservation add-on, so later price changes never alter past bookings.
- Only admins create, update, or deactivate packages and add-ons. Records are
  deactivated with `is_active = false`, never hard deleted.
- Save each data change and its audit log entry in one transaction.
- Never let the browser decide prices, payment status, or reservation status.

### Studio schedule

[`src/db/studio-schedule.ts`](./src/db/studio-schedule.ts) holds the scheduling
rules: the studio is open 8:00 AM to 6:00 PM every day (Asia/Manila time), late
arrivals have a 10-minute grace period, and a booking made less than 3 working
days before the slot counts as short notice.

## Architecture and documentation

The detailed documentation is maintained in [`docs/`](./docs):

- [Project structure guide](./docs/PROJECT_STRUCTURE.md): plain-language,
  folder-by-folder tour of the repository (start here).
- [Studio booking system ERD](./docs/STUDIO-BOOKING-SYSTEM-ERD.md) — tables,
  allowed values, status lifecycle, business rules, and open client questions.
- [Architecture](./docs/ARCHITECTURE.md) — application boundaries, data flow,
  directory map, and integration strategy.
- [Agent instructions](./docs/AGENT_INSTRUCTIONS.md) — coding, security,
  validation, and completion rules for contributors and coding agents.
- [AI prompt library](./prompt/README.md) — reusable briefs for features, bug
  fixes, migrations, Supabase RLS, integrations, UI work, and code reviews.
- [Documentation index](./docs/README.md) — an index of the documents above.

Read the architecture document before changing application behavior. Update the
relevant documentation in the same pull request when changing a data boundary,
security policy, external integration, or team workflow.

## Getting started

### Prerequisites

- Node.js **20.9+**
- npm
- Access to the team's Supabase project
- A Supabase PostgreSQL connection string when generating or applying database
  migrations

### First-time setup

1. Clone the repository and install dependencies:

   ```bash
   git clone <repository-url>
   cd self-portrait-studio
   npm install
   ```

2. Create your local environment file from the tracked template:

   ```bash
   cp .env.example .env.local
   ```

   On Windows PowerShell, use:

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. Get the Supabase URL and publishable key from the team’s approved secret
   manager or Supabase project settings, then populate `.env.local`.

4. If you need database access, set `DATABASE_URL` to the approved development
   database connection string. Do not point local migration commands at a
   shared or production database without explicit team approval.

5. Generate and apply the database migration only when the schema or migration
   history requires it:

   ```bash
   npm run db:generate
   npm run db:migrate
   ```

6. Start the development server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

7. Before opening a pull request, run:

   ```bash
   npm run lint
   npm run test:run
   npm run build
   ```

## Environment variables

`.env.local` is private and ignored by Git. `.env.example` documents the full
set of variable names without secrets.

| Variable                               | Used by                | Required                      | Notes                                                                     |
| -------------------------------------- | ---------------------- | ----------------------------- | ------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Browser and server     | Yes                           | Supabase project URL; safe to expose to the browser                       |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser and server     | Yes                           | Supabase publishable key; safe to expose when RLS is correctly configured |
| `SUPABASE_SECRET_KEY`                  | Server only            | For staff administration      | Supabase secret key for Auth admin calls; never expose to the browser     |
| `SEEDED_USER_PASSWORD`                 | Seed script only       | For `npm run db:seed`         | Password assigned to seeded staff Auth users; never commit a real value   |
| `DATABASE_URL`                         | Server and Drizzle Kit | For database commands/queries | PostgreSQL connection string; never expose to the browser                 |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN`      | Browser                | Optional                      | Public Mapbox token for the portal map; without it the address fallback is shown |
| `NEXT_PUBLIC_MESSENGER_URL`            | Browser                | Optional                      | Messenger handoff link for the Custom Package and success screen; defaults to `https://m.me/` |
| `APP_URL`                              | Server                 | For booking links             | Public HTTPS origin used to build `/portal?token=...` links               |
| `BOTCAKE_AUTOMATION_SECRET`            | Server                 | For Messenger booking links   | Shared secret Botcake sends in `x-automation-secret`; never expose to the browser |
| `CRON_SECRET`                          | Server                 | For automatic no-shows        | Random secret (16+ characters) Vercel sends when it runs a schedule; without it the no-show job stays off. The first run also covers the past 7 days, so check those bookings first |
| `BOTCAKE_BASE_URL`                     | Server                 | When Botcake outbound API is used | Provider endpoint                                                      |
| `BOTCAKE_API_KEY`                      | Server                 | When Botcake outbound API is used | Provider secret                                                        |
| `PAYMENT_SERVICE_BASE_URL`             | Server                 | When payments are enabled     | Payment provider endpoint                                                 |
| `PAYMENT_SERVICE_API_KEY`              | Server                 | When payments are enabled     | Payment provider secret                                                   |
| `CONTAVO_BASE_URL`                     | Server                 | When Contavo is enabled       | Provider endpoint                                                         |
| `CONTAVO_API_KEY`                      | Server                 | When Contavo is enabled       | Provider secret                                                           |

### Secret-handling rules

- Never commit `.env.local`, credentials, private keys, webhook secrets, or
  connection strings.
- Never use the `NEXT_PUBLIC_` prefix for `DATABASE_URL`, a service-role key,
  or any provider secret.
- Rotate a secret through the approved secret-management process if it is
  exposed in a commit, issue, log, or chat.
- Do not paste production credentials into test fixtures or screenshots.

## Daily development

| Command               | Purpose                                                  |
| --------------------- | -------------------------------------------------------- |
| `npm run dev`         | Start the local Next.js development server               |
| `npm run lint`        | Run ESLint across the project                            |
| `npm run build`       | Produce a production build and run TypeScript validation |
| `npm run test`        | Run the Vitest suite in watch mode                       |
| `npm run test:run`    | Run the Vitest suite once                                |
| `npm run db:generate` | Generate Drizzle migrations from `src/db/schemas/`       |
| `npm run db:migrate`  | Apply Drizzle migrations using `DATABASE_URL`            |
| `npm run db:seed`     | Insert idempotent demo data using `DATABASE_URL`         |
| `npm run db:studio`   | Open Drizzle Studio using `DATABASE_URL`                 |

### UI development

Use the existing Tailwind and shadcn/ui conventions. The project is initialized
with the Supabase shadcn registry, so components can be added through the
shadcn CLI rather than copied manually. Keep shared UI primitives in
`src/components/ui/`; compose feature-specific components outside that folder.

### Public booking portal

The customer portal is served at `/portal` by the thin wrapper in
`src/app/(public)/portal/page.tsx`. It is public and does not require a staff
session; the public-path allowlist lives in `src/lib/public-paths.ts` and is
used by `src/lib/proxy.ts`.

Portal-specific UI and flow logic live in `src/modules/booking/portal/`. A customer
opens `/portal?token=<token>`; `portal.loader.ts` checks the token on the server
and loads active packages, add-ons, and real availability, and `portal.data.ts`
maps them into the view model. Invalid links show a neutral notice. The Custom
Package is a Messenger handoff rather than a quote-request form.

Confirming sends the customer's choices to `submitPortalBookingAction`, which
rate-limits the request and creates the reservations through the Booking &
Reservation service with server-side pricing.

Botcake calls `POST /api/integrations/botcake/booking-link` with the shared
secret when a customer sends the **Book Now** keyword. The endpoint records the
Messenger contact, issues a fresh 24-hour personal portal link, and returns
`bookingUrl` and `expiresAt` for the Botcake auto-reply. A first-time Messenger
contact books by entering a name and email in the portal; no mobile number is
required.

Staff can also create a link for an existing customer on the **Booking links**
screen (`/booking-links`). The app shows the link once, and staff copy it and
send it themselves.

### Supabase client usage

The Supabase shadcn block provides:

- `src/lib/client.ts` for browser components
- `src/lib/server.ts` for server components, route handlers, and server actions
- `src/lib/proxy.ts` for session-refresh behavior, called from `src/proxy.ts`
- `src/lib/supabase-admin.ts` for server-only staff Auth administration using
  `SUPABASE_SECRET_KEY` (never import it from client components)

## Database workflow

The Drizzle tables live in [`src/db/schemas/`](./src/db/schemas), one file per
table, with shared enums in `enums.ts`. `src/db/schema.ts` re-exports them for
older imports. The Zod schemas that validate incoming data (DTOs) are kept
separately in [`src/schemas/`](./src/schemas) and are not derived from the
tables.

`npm run db:seed` inserts demo data from
[`src/db/seed-data.ts`](./src/db/seed-data.ts): staff accounts, customers, the
Solo/Duo, Squad, and Custom packages, add-ons, reservations, payments, and audit
log entries. It also creates the matching Supabase Auth users through the
server-only admin client using `SEEDED_USER_PASSWORD`, then links them to the
`staff.auth_user_id` column. Every seed row has a fixed ID, so re-running the
seed skips existing rows instead of duplicating or overwriting them.

When the server starts, `src/instrumentation.ts` pings the database and logs
whether it is connected. A failed ping never stops the server.

### Making a schema change

1. Confirm the change belongs in the relational database and determine its
   authorization model before editing the schema.
2. Update the table file in `src/db/schemas/` and the matching Zod schema in
   `src/schemas/`, and update the ERD document if a rule or field changes.
   A new table must call `.enableRLS()`.
3. Generate a migration with `npm run db:generate`.
4. Review the generated SQL carefully, including destructive operations,
   defaults, indexes, foreign keys, and RLS implications.
5. Apply it only to the intended environment with `npm run db:migrate`.
6. Update the architecture documentation if the data model or data flow changes.

Generated migrations are source-controlled. Do not edit migration metadata by
hand. Do not apply unreviewed or destructive changes to shared databases.

> `updated_at` currently receives an insert default only. Add an update trigger
> or update it explicitly in the write path before treating it as a reliable
> last-modified timestamp.

## Repository layout

```text
src/
├── app/                      # App Router pages, layouts, and route handlers
│   ├── (public)/portal/      # "/portal": thin wrapper for the public booking portal
│   ├── (workspace)/          # Staff workspace: today, reservations, payments, booking-links, packages, blocked-dates, staff, audit-log
│   ├── api/health/           # Liveness endpoint
│   ├── api/cron/no-shows/    # Daily job that marks missed bookings as no-shows
│   ├── api/integrations/botcake/booking-link/ # Botcake "Book Now" booking-link endpoint
│   └── auth/                 # Login page and auth callback
├── components/
│   ├── media/                # Shared brand and studio images
│   ├── shell/                # Workspace shell, navigation, signed-in staff, and shared screen state
│   ├── types/                # Shared UI types for the workspace screens
│   └── ui/                   # Shared UI primitives (Button, BrandLogo, Progress, dialogs, etc.)
├── modules/
│   ├── addon/                # Add-on CRUD, rules, actions, and admin panel
│   ├── audit-log/            # Append-only audit repository, admin read action, and view
│   ├── availability/         # Blocked dates and held-slot availability
│   ├── blocked-dates/        # Admin screen and actions to block and unblock dates
│   ├── booking/              # Booking service, repository, rules, and public portal
│   │   └── portal/           # Public portal flow, loader, actions, helpers, and components
│   ├── booking-links/        # Hashed-token personal booking links and the staff screen
│   ├── customers/            # Customer CRUD, validation, and actions
│   ├── messenger/            # Messenger contacts and Botcake booking-link handling
│   ├── package/              # Package CRUD, rules, actions, and admin panel
│   ├── payments/             # Payment recording, reversals, and the Payments screen
│   ├── reservations/         # Reservation reads, front desk changes, and the Today and Reservations screens
│   └── staff/                # Staff CRUD, Supabase Auth login, and admin screen
├── db/
│   ├── index.ts              # Server-only Drizzle client
│   ├── schemas/              # One Drizzle table file per table, plus enums
│   ├── schema.ts             # Compatibility re-export of ./schemas
│   ├── ping.ts               # Database connection check
│   ├── seed.ts               # Seed runner (npm run db:seed)
│   ├── seed-data.ts          # Demo data and its validation
│   └── studio-schedule.ts    # Opening hours, slots, grace period, short notice
├── schemas/                  # Zod DTO schemas for validating incoming data
├── lib/
│   ├── client.ts             # Supabase browser client
│   ├── server.ts             # Supabase server client
│   ├── proxy.ts              # Supabase session refresh helper
│   ├── auth.ts               # Server-side active-staff and admin checks
│   ├── actions.ts            # Shared server-action result and error helpers
│   ├── workspace-auth.ts     # Workspace layout/root page auth resolution
│   ├── supabase-admin.ts     # Server-only staff Auth admin helper
│   ├── rate-limit.ts         # In-memory rate limiter for public endpoints
│   ├── secret-matches.ts     # Constant-time check of a shared secret
│   ├── public-paths.ts       # Allowlist for unauthenticated routes such as /portal
│   └── integrations/         # Server-only provider configuration contracts
├── instrumentation.ts        # Runs the database ping at server startup
├── proxy.ts                  # Next.js proxy that refreshes the session
└── __tests__/                # Vitest tests

docs/                         # ERD, architecture, progress checklist, agent guidance, and templates
drizzle/                      # SQL migrations 0000-0010 and Drizzle metadata
prompt/                       # Reusable prompts for AI-assisted development work
drizzle.config.ts             # Drizzle Kit configuration
components.json               # shadcn/ui configuration and Supabase registry
```

## Security and data handling

### Authentication and authorization

- Identify the current user on the server with the Supabase server client.
- `/portal` is the public customer route. It must never expose staff data,
  database credentials, or server-only environment values.
- Do not trust user IDs, role flags, Storage paths, prices, or provider status
  values sent by the browser.
- Do not make authorization decisions from editable Supabase `user_metadata`.
- Every `public`-schema table exposed to Supabase must have Row Level Security
  enabled and policies that enforce ownership.
- `TO authenticated` confirms a role but does **not** limit access to the
  caller’s records. Combine it with an ownership predicate.
- Updates require both `USING` and `WITH CHECK` ownership conditions.

### Storage

- Treat operational documents and other uploaded files as private business data.
- Store object paths in the owning domain record; never persist long-lived
  public URLs.
- Generate short-lived signed URLs only after confirming the requesting user is
  authorized to access the object.
- Storage policies must enforce the same role, tenant, or ownership boundary as
  the database.

### Validation and provider calls

- Validate every route parameter, mutation payload, webhook payload, and
  provider response with Zod.
- Validate money, add-on quantities, reservation dates, status transitions, and
  permitted Storage paths before persistence or provider calls.
- Verify payment and provider webhook signatures against the raw request body.
- Make webhook handlers idempotent: providers may retry the same event.
- Do not log credentials, complete payment details, signed URLs, or raw
  sensitive provider payloads.

See [`docs/AGENT_INSTRUCTIONS.md`](./docs/AGENT_INSTRUCTIONS.md) for the full
implementation checklist.

## External integrations

The configuration boundary is
[`src/lib/integrations/contracts.ts`](./src/lib/integrations/contracts.ts).
It reads typed, server-only configuration for Botcake, the payment service, and
Contavo. Botcake's **Book Now** flow is wired through
`POST /api/integrations/botcake/booking-link`, which issues portal links; the
payment service and Contavo integrations do not make provider requests yet.

When introducing a provider client:

1. Keep it in `src/lib/integrations/` and expose a narrow domain operation.
2. Call it only from server-side code.
3. Define request/response Zod schemas and map provider errors to safe
   application errors.
4. Set timeouts and retry only idempotent operations.
5. Verify webhook signatures and store idempotency keys before side effects.
6. Document the required environment variables, data shared with the provider,
   and any operational runbook.

## Team workflow

### Before starting work

- Read the architecture and agent instructions for the affected area.
- Search for existing routes, components, schemas, and integration contracts.
- Write down the affected area, user outcome, authorization rule, data
  impact, audit-log behavior, and validation plan. Use the
  [AI prompt library](./prompt/README.md) for scoped work.

### Pull requests

Keep pull requests focused and include:

- a clear description of the user-visible behavior and the affected area
  (booking, sessions, payments, or admin);
- database migrations and RLS/Storage changes when data access changes;
- transaction, audit-log, and retry behavior for booking, payment, or status
  changes;
- tests for new or changed behavior (Vitest);
- documentation updates when boundaries or workflows change; and
- confirmation that `npm run lint`, `npm run test:run`, and `npm run build`
  passed.

Request review before applying migrations to a shared environment. Flag changes
that can affect existing users, data retention, payment flows, or provider
costs.

### Definition of done

A change is complete when it satisfies its acceptance criteria, enforces the
correct user/object authorization, validates external input, preserves secret
boundaries, updates needed documentation, and passes the relevant validation
commands.

## Deployment

AWS is the intended deployment target but deployment infrastructure has not yet
been committed. Before the first deployment, the team must define:

- environment-specific secret storage and rotation;
- an AWS runtime, network boundary, domain, TLS, and logging strategy;
- CI/CD checks for linting, builds, migrations, and rollback;
- a reviewed migration and backup/restore process; and
- production Supabase Auth, RLS, Storage, and webhook configuration.

Do not treat a successful local build as proof that a production configuration
is ready.

## Troubleshooting

| Problem                                       | What to check                                                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Supabase client reports missing configuration | Confirm both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` exist in `.env.local`, then restart `npm run dev` |
| Drizzle command fails before connecting       | Confirm `DATABASE_URL` is set and is reachable from your machine                                                                     |
| A query or update returns no rows             | Check RLS policies, ownership predicates, and the required `SELECT` policy for updates                                               |
| An uploaded file cannot be read               | Check the Storage object path, bucket privacy, signed URL generation, and Storage policies                                           |
| A production build fails locally              | Run `npm run lint`, inspect the first TypeScript error, and verify local environment requirements without exposing secrets           |
| Provider webhook fails or repeats             | Verify the raw-body signature check and idempotency handling before retrying events                                                  |

## Need help?

Start with the documentation in [`docs/`](./docs). For repository-specific
implementation questions, include the route or component, expected behavior,
affected user role, relevant error output with secrets removed, and the
validation already attempted.
