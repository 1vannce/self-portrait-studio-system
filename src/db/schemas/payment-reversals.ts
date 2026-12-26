import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { payments } from "./payments";
import { staff } from "./staff";

// Payment reversals: one row marks a payment as recorded by mistake. The
// payment row itself never changes; it only stops counting toward the balance.
// The unique payment ID means a payment can be reversed once, for its full
// amount.
//
// RLS is on with no policies, so the Supabase Data API cannot read or change
// this table. The server reaches it through Drizzle as the table owner.
export const paymentReversals = pgTable(
    "payment_reversals",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        paymentId: uuid("payment_id")
            .notNull()
            .unique()
            .references(() => payments.id, { onDelete: "restrict" }),
        staffId: uuid("staff_id")
            .notNull()
            .references(() => staff.id, { onDelete: "restrict" }),
        reason: text("reason").notNull(),
        reversedAt: timestamp("reversed_at", { withTimezone: true }).notNull(),
        createdAt: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [index("payment_reversals_staff_id_idx").on(table.staffId)],
).enableRLS();
