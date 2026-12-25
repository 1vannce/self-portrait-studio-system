import { date, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Blocked dates: days the studio is closed, such as a public holiday or a
// team event an admin blocks. No time slot can be booked on a blocked date.
// Admins add and remove rows on the Blocked dates screen. Removing one deletes
// the row; the audit log keeps the date and the reason.
//
// RLS is on with no policies, so the Supabase Data API cannot read or change
// this table. The server reaches it through Drizzle as the table owner.
export const blockedDates = pgTable("blocked_dates", {
    id: uuid("id").defaultRandom().primaryKey(),
    date: date("date", { mode: "string" }).notNull().unique(),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
}).enableRLS();
