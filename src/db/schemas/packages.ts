import { sql } from "drizzle-orm";
import {
    boolean,
    check,
    integer,
    numeric,
    pgTable,
    text,
    timestamp,
    uuid,
} from "drizzle-orm/pg-core";

// RLS is on with no policies, so the Supabase Data API cannot read or change
// this table. The server reaches it through Drizzle as the table owner.
export const packages = pgTable(
    "packages",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        name: text("name").notNull(),
        inclusions: text("inclusions").notNull(),
        isQuoteOnly: boolean("is_quote_only").default(false).notNull(),
        price: numeric("price", { precision: 12, scale: 2 }),
        maxPax: integer("max_pax").notNull(),
        // People covered by the package price (Solo/Duo 2, Squad 4). Kids
        // aged 6 to 12 fill these places before any extra-person add-on.
        includedPax: integer("included_pax").default(1).notNull(),
        sessionMin: integer("session_min"),
        selectionMin: integer("selection_min").notNull(),
        overtimeIntervalMin: integer("overtime_interval_min").notNull(),
        overtimeRate: numeric("overtime_rate", {
            precision: 12,
            scale: 2,
        }).notNull(),
        isActive: boolean("is_active").default(true).notNull(),
        createdAt: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        check(
            "packages_quote_only_terms_check",
            sql`(${table.isQuoteOnly} = true AND ${table.price} IS NULL AND ${table.sessionMin} IS NULL) OR (${table.isQuoteOnly} = false AND ${table.price} IS NOT NULL AND ${table.sessionMin} IS NOT NULL)`,
        ),
        check(
            "packages_included_pax_check",
            sql`${table.includedPax} >= 1 AND ${table.includedPax} <= ${table.maxPax}`,
        ),
    ],
).enableRLS();
