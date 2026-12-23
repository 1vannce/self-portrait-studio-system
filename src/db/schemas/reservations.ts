import {
    index,
    integer,
    numeric,
    pgTable,
    text,
    timestamp,
    uuid,
} from "drizzle-orm/pg-core";

import { customers } from "./customers";
import { reservationStatus } from "./enums";
import { packages } from "./packages";

// RLS is on with no policies, so the Supabase Data API cannot read or change
// this table. The server reaches it through Drizzle as the table owner.
export const reservations = pgTable(
    "reservations",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        code: text("code").notNull().unique(),
        customerId: uuid("customer_id")
            .notNull()
            .references(() => customers.id, { onDelete: "restrict" }),
        packageId: uuid("package_id")
            .notNull()
            .references(() => packages.id, { onDelete: "restrict" }),
        scheduledAt: timestamp("scheduled_at", {
            withTimezone: true,
        }).notNull(),
        pax: integer("pax").notNull(),
        pets: integer("pets").notNull(),
        occasion: text("occasion"),
        backdrop: text("backdrop").notNull(),
        status: reservationStatus("status").default("confirmed").notNull(),
        packagePrice: numeric("package_price", {
            precision: 12,
            scale: 2,
        }).notNull(),
        sessionMin: integer("session_min").notNull(),
        overtimeIntervalMin: integer("overtime_interval_min").notNull(),
        overtimeRate: numeric("overtime_rate", {
            precision: 12,
            scale: 2,
        }).notNull(),
        startedAt: timestamp("started_at", { withTimezone: true }),
        endedAt: timestamp("ended_at", { withTimezone: true }),
        overtimeCharge: numeric("overtime_charge", { precision: 12, scale: 2 })
            .default("0")
            .notNull(),
        createdAt: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        index("reservations_customer_id_idx").on(table.customerId),
        index("reservations_package_id_idx").on(table.packageId),
        index("reservations_scheduled_at_idx").on(table.scheduledAt),
    ],
).enableRLS();

/**
 * Statuses whose reservation no longer holds its time slot.
 *
 * The exclusion constraint `reservations_no_overlapping_holds` (custom SQL in
 * drizzle/0006_reservation_hold_overlap.sql, which Drizzle cannot express)
 * stops two reservations that still hold their time slot from overlapping.
 * Each holds one hour from `scheduled_at`. Its status list must match this
 * constant; a test checks that.
 */
export const RELEASED_RESERVATION_STATUSES = ["cancelled", "no_show"] as const;
