import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { customers } from "./customers";

// A Messenger user who has messaged the Page. The Page-scoped PSID is the
// identity we receive from Botcake; the contact is linked to a customer once a
// booking is confirmed. RLS is on with no policies, so the Supabase Data API
// cannot read or change this table; server code uses Drizzle as table owner.
export const messengerContacts = pgTable(
    "messenger_contacts",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        psid: text("psid").notNull().unique(),
        displayName: text("display_name"),
        customerId: uuid("customer_id").references(() => customers.id, {
            onDelete: "set null",
        }),
        createdAt: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        index("messenger_contacts_customer_id_idx").on(table.customerId),
    ],
).enableRLS();
