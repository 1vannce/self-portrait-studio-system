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

- Anything CI already enforces: ESLint, type errors, and build failures
  (`npm run lint`, `npm run test:run`, `npm run build`)
- Generated files: `drizzle/meta/`, generated `drizzle/*.sql` migrations (review
  the `src/db/schema.ts` change instead), and `package-lock.json`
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
- Hand-written SQL in `drizzle/custom/` is safe to run on a database that
  already has data
