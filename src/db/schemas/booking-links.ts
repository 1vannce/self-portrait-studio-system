import { sql } from "drizzle-orm";
import {
    check,
    index,
    pgTable,
    text,
    timestamp,
    uuid,
} from "drizzle-orm/pg-core";

import { customers } from "./customers";
import { messengerContacts } from "./messenger-contacts";
import { staff } from "./staff";

// Booking links: the personal link a customer opens to book. The link carries
// a random token; only its SHA-256 hash is stored, so a database leak cannot
// be used to open anyone's link. A link works until `expires_at` (24 hours
// after it is issued). It stops working once `used_at` is set, which happens
// in the same transaction that creates the reservation, or once `revoked_at`
// is set because another link of the same owner made a booking. `used_at` only
// ever means a reservation was made.
//
// A link belongs to either an existing customer or a Messenger contact that
// has not booked yet. The check constraint keeps exactly one owner set.
//
// RLS is on with no policies, so the Supabase Data API cannot read or change
// this table. The server reaches it through Drizzle as the table owner.
export const bookingLinks = pgTable(
    "booking_links",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        customerId: uuid("customer_id").references(() => customers.id, {
            onDelete: "cascade",
        }),
        messengerContactId: uuid("messenger_contact_id").references(
            () => messengerContacts.id,
            { onDelete: "cascade" },
        ),
        tokenHash: text("token_hash").notNull().unique(),
        expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
        usedAt: timestamp("used_at", { withTimezone: true }),
        revokedAt: timestamp("revoked_at", { withTimezone: true }),
        // Null when the link is issued by the system rather than by a staff member.
        createdByStaffId: uuid("created_by_staff_id").references(
            () => staff.id,
            { onDelete: "set null" },
        ),
        createdAt: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        index("booking_links_customer_id_idx").on(table.customerId),
        index("booking_links_messenger_contact_id_idx").on(
            table.messengerContactId,
        ),
        check(
            "booking_links_owner_check",
            sql`(${table.customerId} IS NOT NULL) <> (${table.messengerContactId} IS NOT NULL)`,
        ),
    ],
).enableRLS();
