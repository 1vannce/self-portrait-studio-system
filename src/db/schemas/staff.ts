import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { staffRole } from "./enums";

export const staff = pgTable("staff", {
    id: uuid("id").defaultRandom().primaryKey(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull().unique(),
    password: text("password").notNull(),
    role: staffRole("role").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
});
