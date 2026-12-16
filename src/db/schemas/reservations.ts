import { sql } from "drizzle-orm";
import {
    index,
    integer,
    numeric,
    pgTable,
    text,
    timestamp,
    uniqueIndex,
    uuid,
} from "drizzle-orm/pg-core";

import { customers } from "./customers";
import { reservationStatus } from "./enums";
import { packages } from "./packages";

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
        // Two reservations that still hold their time slot cannot start at
        // the same time. Keep the status list in step with
        // RELEASED_RESERVATION_STATUSES below.
        uniqueIndex("reservations_held_scheduled_at_key")
            .on(table.scheduledAt)
            .where(sql`"status" NOT IN ('cancelled', 'no_show')`),
    ],
);

/** Statuses whose reservation no longer holds its time slot. */
export const RELEASED_RESERVATION_STATUSES = ["cancelled", "no_show"] as const;
