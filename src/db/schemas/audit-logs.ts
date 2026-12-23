import {
    index,
    jsonb,
    pgTable,
    text,
    timestamp,
    uuid,
} from "drizzle-orm/pg-core";

import { auditAction } from "./enums";
import { staff } from "./staff";

// RLS is on with no policies, so the Supabase Data API cannot read or change
// this table. The server reaches it through Drizzle as the table owner.
export const auditLogs = pgTable(
    "audit_logs",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        staffId: uuid("staff_id").references(() => staff.id, {
            onDelete: "set null",
        }),
        action: auditAction("action").notNull(),
        tableName: text("table_name").notNull(),
        recordId: uuid("record_id"),
        oldValues: jsonb("old_values"),
        newValues: jsonb("new_values"),
        ipAddress: text("ip_address"),
        createdAt: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [index("audit_logs_staff_id_idx").on(table.staffId)],
).enableRLS();
