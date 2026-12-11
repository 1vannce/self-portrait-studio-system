# Review instructions

Review rules only. Project context and the full working rules are in
[`docs/AGENT_INSTRUCTIONS.md`](./docs/AGENT_INSTRUCTIONS.md) and
[`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md). Reviews read this file from
`main`, so a change to it applies after it merges.

## What Important means here

Reserve Important for findings that would break behavior, leak data, lose
money or stock records, or are hard to undo. That includes:

- Missing authentication or authorization, or trusting a user ID, role, price,
  or quantity sent by the browser
- A `public`-schema table without RLS, or an update policy without both `USING`
  and `WITH CHECK`
- Secrets, server keys, or Drizzle code reachable from client code, or a server
  credential with a `NEXT_PUBLIC_` prefix
- Money stored or computed as floating point
- Deleting or overwriting finalized bills, payments, stock movements, or audit
  records instead of recording a reversal or correction
- A migration that loses data, or a schema change without a matching migration

Style, naming, and refactoring suggestions are Nit at most.

## Cap the nits

Report at most five Nits per review.

## Do not report

- Anything CI already enforces: lint, test, and build failures (`npm run lint`,
  `npm run test:run`, `npm run build`)
- Style or naming in generated files: `drizzle/meta/`, generated `drizzle/*.sql`
  migrations, and `package-lock.json`. Still flag destructive SQL (see Always
  check)
- Style in shadcn/ui primitives under `src/components/ui/`
- The `AGENTS.md` block between `BEGIN:nextjs-agent-rules` and
  `END:nextjs-agent-rules`, which `next dev` writes

## Always check

- Mutation input, route parameters, webhook payloads, and provider responses
  are parsed with Zod on the server
- Access control does not read Supabase `user_metadata`
- Storage files are served through signed URLs issued after an authorization
  check, never from a client-provided path or a permanent public URL
- Webhooks verify the provider signature on the raw body and handle retries
  with an idempotency key
- Inventory changes write a stock movement with actor and reason, not only a
  new count
- Reservation changes cannot overbook and only allow valid status transitions
- Changes that cross Booking, POS & Billing, and Inventory run in one
  transaction or have a defined compensating action
- Tokens, credentials, and customer contact details are not logged
- Migration SQL, generated or in `drizzle/custom/`, is safe to run on a
  database that already has data: flag `DROP`, a column type change, a rename
  generated as drop and add, or a `NOT NULL` column added without a default
- `drizzle/meta/` changes come only from `npm run db:generate` and match the
  SQL, not hand edits
- `drizzle-zod` schemas stay aligned with `src/db/schema.ts`
- Storage policies change along with RLS when data access changes
- Behavior changes come with a test where the area already has tests
