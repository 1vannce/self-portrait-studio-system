import {
    index,
    numeric,
    pgTable,
    text,
    timestamp,
    uuid,
} from "drizzle-orm/pg-core";

import { paymentMethod } from "./enums";
import { reservations } from "./reservations";
import { staff } from "./staff";

// RLS is on with no policies, so the Supabase Data API cannot read or change
// this table. The server reaches it through Drizzle as the table owner.
export const payments = pgTable(
    "payments",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        reservationId: uuid("reservation_id")
            .notNull()
            .references(() => reservations.id, { onDelete: "restrict" }),
        staffId: uuid("staff_id")
            .notNull()
            .references(() => staff.id, { onDelete: "restrict" }),
        method: paymentMethod("method").notNull(),
        amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
        referenceNo: text("reference_no"),
        paidAt: timestamp("paid_at", { withTimezone: true }).notNull(),
        createdAt: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        index("payments_reservation_id_idx").on(table.reservationId),
        index("payments_staff_id_idx").on(table.staffId),
    ],
).enableRLS();
