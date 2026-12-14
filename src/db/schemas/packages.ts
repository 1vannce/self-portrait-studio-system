import {
    boolean,
    integer,
    numeric,
    pgTable,
    text,
    timestamp,
    uuid,
} from "drizzle-orm/pg-core";

export const packages = pgTable("packages", {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    inclusions: text("inclusions").notNull(),
    price: numeric("price", { precision: 12, scale: 2 }).notNull(),
    maxPax: integer("max_pax").notNull(),
    sessionMin: integer("session_min").notNull(),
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
});
