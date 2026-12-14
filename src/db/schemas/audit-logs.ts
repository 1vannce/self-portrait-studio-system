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
);
