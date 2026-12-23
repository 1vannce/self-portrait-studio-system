import { boolean, pgSchema, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { staffRole } from "./enums";

const auth = pgSchema("auth");

const authUsers = auth.table("users", {
    id: uuid("id").primaryKey(),
});

// RLS is on with no policies, so the Supabase Data API cannot read or change
// this table. The server reaches it through Drizzle as the table owner.
export const staff = pgTable("staff", {
    id: uuid("id").defaultRandom().primaryKey(),
    authUserId: uuid("auth_user_id")
        .unique()
        .references(() => authUsers.id, { onDelete: "set null" }),
    fullName: text("full_name").notNull(),
    email: text("email").notNull().unique(),
    role: staffRole("role").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
}).enableRLS();
