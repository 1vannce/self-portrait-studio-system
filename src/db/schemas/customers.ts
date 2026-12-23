import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Customers who start a booking from Messenger may not share a mobile number,
// so `mobile` is optional. It stays unique when present.
//
// RLS is on with no policies, so the Supabase Data API cannot read or change
// this table. The server reaches it through Drizzle as the table owner.
export const customers = pgTable("customers", {
    id: uuid("id").defaultRandom().primaryKey(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    mobile: text("mobile").unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
}).enableRLS();
