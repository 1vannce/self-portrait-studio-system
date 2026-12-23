import {
    index,
    integer,
    numeric,
    pgTable,
    timestamp,
    unique,
    uuid,
} from "drizzle-orm/pg-core";

import { addons } from "./addons";
import { reservations } from "./reservations";

// RLS is on with no policies, so the Supabase Data API cannot read or change
// this table. The server reaches it through Drizzle as the table owner.
export const reservationAddons = pgTable(
    "reservation_addons",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        reservationId: uuid("reservation_id")
            .notNull()
            .references(() => reservations.id, { onDelete: "cascade" }),
        addonId: uuid("addon_id")
            .notNull()
            .references(() => addons.id, { onDelete: "restrict" }),
        quantity: integer("quantity").default(1).notNull(),
        unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
        createdAt: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        unique("reservation_addons_reservation_id_addon_id_unique").on(
            table.reservationId,
            table.addonId,
        ),
        index("reservation_addons_reservation_id_idx").on(table.reservationId),
        index("reservation_addons_addon_id_idx").on(table.addonId),
    ],
).enableRLS();
