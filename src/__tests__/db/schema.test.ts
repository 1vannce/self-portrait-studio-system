import { readFileSync } from "node:fs";
import path from "node:path";

import { getTableName, is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
    addons,
    auditAction,
    auditLogs,
    blockedDates,
    bookingLinks,
    customers,
    messengerContacts,
    packages,
    paymentMethod,
    paymentReversals,
    payments,
    RELEASED_RESERVATION_STATUSES,
    reservationAddons,
    reservations,
    reservationStatus,
    staff,
    staffRole,
} from "@/db/schemas";
import * as compatibilityBarrel from "@/db/schema";
import * as schemas from "@/db/schemas";
import { STUDIO_SCHEDULE_CONFIG } from "@/db/studio-schedule";

function columnsOf(table: PgTable) {
    return getTableConfig(table).columns;
}

function columnNames(table: PgTable) {
    return columnsOf(table).map((column) => column.name);
}

function column(table: PgTable, name: string) {
    const found = columnsOf(table).find((candidate) => candidate.name === name);
    if (!found) {
        throw new Error(`Column ${name} not found on ${getTableName(table)}`);
    }
    return found;
}

function foreignKeysOf(table: PgTable) {
    return getTableConfig(table).foreignKeys.map((foreignKey) => {
        const reference = foreignKey.reference();
        return {
            columns: reference.columns.map((candidate) => candidate.name),
            foreignTable: getTableName(reference.foreignTable),
            foreignColumns: reference.foreignColumns.map(
                (candidate) => candidate.name,
            ),
            onDelete: foreignKey.onDelete ?? "no action",
        };
    });
}

function indexesOf(table: PgTable) {
    return getTableConfig(table).indexes.map((tableIndex) => ({
        name: tableIndex.config.name,
        columns: tableIndex.config.columns.map((candidate) =>
            "name" in candidate ? candidate.name : undefined,
        ),
    }));
}

describe("Enum definitions", () => {
    it("matches the ERD allowed values", () => {
        expect(reservationStatus.enumValues).toEqual([
            "confirmed",
            "checked_in",
            "in_session",
            "completed",
            "cancelled",
            "no_show",
        ]);
        expect(paymentMethod.enumValues).toEqual(["cash", "qrph"]);
        expect(staffRole.enumValues).toEqual(["staff", "admin"]);
        expect(auditAction.enumValues).toEqual([
            "create",
            "update",
            "deactivate",
            "login",
            "logout",
            "login_failed",
        ]);
    });
});

describe("ERD table mapping", () => {
    it("maps every ERD entity to its table", () => {
        expect(
            [
                customers,
                packages,
                addons,
                reservations,
                reservationAddons,
                payments,
                staff,
                auditLogs,
            ].map(getTableName),
        ).toEqual([
            "customers",
            "packages",
            "addons",
            "reservations",
            "reservation_addons",
            "payments",
            "staff",
            "audit_logs",
        ]);
    });

    it("exposes the same entities through the compatibility barrel", () => {
        expect(compatibilityBarrel.customers).toBe(customers);
        expect(compatibilityBarrel.auditLogs).toBe(auditLogs);
    });
});

describe("Column definitions", () => {
    it("customers has the expected columns and constraints", () => {
        expect(columnNames(customers)).toEqual([
            "id",
            "full_name",
            "email",
            "mobile",
            "created_at",
            "updated_at",
        ]);
        expect(customers.id.primary).toBe(true);
        expect(customers.id.hasDefault).toBe(true);
        expect(customers.mobile.isUnique).toBe(true);
        expect(customers.mobile.notNull).toBe(false);
        expect(customers.fullName.notNull).toBe(true);
        expect(customers.email.notNull).toBe(true);
        expect(customers.createdAt.hasDefault).toBe(true);
        expect(customers.updatedAt.hasDefault).toBe(true);
    });

    it("messenger_contacts stores one row per PSID with RLS enabled", () => {
        expect(getTableName(messengerContacts)).toBe("messenger_contacts");
        expect(columnNames(messengerContacts)).toEqual([
            "id",
            "psid",
            "display_name",
            "customer_id",
            "created_at",
            "updated_at",
        ]);
        expect(messengerContacts.psid.isUnique).toBe(true);
        expect(messengerContacts.displayName.notNull).toBe(false);
        expect(messengerContacts.customerId.notNull).toBe(false);
        expect(getTableConfig(messengerContacts).enableRLS).toBe(true);
        expect(indexesOf(messengerContacts)).toEqual([
            {
                name: "messenger_contacts_customer_id_idx",
                columns: ["customer_id"],
            },
        ]);
    });

    it("booking_links belongs to exactly one customer or Messenger contact", () => {
        expect(columnNames(bookingLinks)).toEqual([
            "id",
            "customer_id",
            "messenger_contact_id",
            "token_hash",
            "expires_at",
            "used_at",
            "revoked_at",
            "created_by_staff_id",
            "created_at",
        ]);
        expect(bookingLinks.customerId.notNull).toBe(false);
        expect(bookingLinks.messengerContactId.notNull).toBe(false);
        expect(
            getTableConfig(bookingLinks).checks.map((candidate) => candidate.name),
        ).toEqual(["booking_links_owner_check"]);
        expect(indexesOf(bookingLinks)).toEqual([
            { name: "booking_links_customer_id_idx", columns: ["customer_id"] },
            {
                name: "booking_links_messenger_contact_id_idx",
                columns: ["messenger_contact_id"],
            },
        ]);
    });

    it("packages has the expected columns, types, and defaults", () => {
        expect(columnNames(packages)).toEqual([
            "id",
            "name",
            "inclusions",
            "is_quote_only",
            "price",
            "max_pax",
            "included_pax",
            "session_min",
            "selection_min",
            "overtime_interval_min",
            "overtime_rate",
            "is_active",
            "created_at",
            "updated_at",
        ]);
        expect(packages.id.primary).toBe(true);
        expect(packages.isQuoteOnly.notNull).toBe(true);
        expect(packages.isQuoteOnly.default).toBe(false);
        expect(packages.price.columnType).toBe("PgNumeric");
        expect(packages.price.dataType).toBe("string");
        expect(packages.price.notNull).toBe(false);
        expect(packages.sessionMin.notNull).toBe(false);
        expect(packages.overtimeRate.columnType).toBe("PgNumeric");
        expect(packages.maxPax.columnType).toBe("PgInteger");
        expect(packages.isActive.notNull).toBe(true);
        expect(packages.isActive.default).toBe(true);
        expect(packages.includedPax.columnType).toBe("PgInteger");
        expect(packages.includedPax.notNull).toBe(true);
        expect(packages.includedPax.default).toBe(1);
        expect(
            getTableConfig(packages).checks.map((candidate) => candidate.name),
        ).toEqual([
            "packages_quote_only_terms_check",
            "packages_included_pax_check",
        ]);
    });

    it("blocked_dates has one row per date and RLS enabled", () => {
        expect(getTableName(blockedDates)).toBe("blocked_dates");
        expect(columnNames(blockedDates)).toEqual([
            "id",
            "date",
            "reason",
            "created_at",
            "updated_at",
        ]);
        expect(blockedDates.id.primary).toBe(true);
        expect(blockedDates.date.columnType).toBe("PgDateString");
        expect(blockedDates.date.notNull).toBe(true);
        expect(blockedDates.date.isUnique).toBe(true);
        expect(blockedDates.reason.notNull).toBe(true);
        expect(getTableConfig(blockedDates).enableRLS).toBe(true);
    });

    it("addons has the expected columns, types, and defaults", () => {
        expect(columnNames(addons)).toEqual([
            "id",
            "name",
            "description",
            "price",
            "unit",
            "allows_quantity",
            "is_active",
            "created_at",
            "updated_at",
        ]);
        expect(addons.id.primary).toBe(true);
        expect(addons.price.columnType).toBe("PgNumeric");
        expect(addons.allowsQuantity.notNull).toBe(true);
        expect(addons.isActive.default).toBe(true);
        expect(addons.description.columnType).toBe("PgText");
    });

    it("reservations has the expected columns, nullability, and defaults", () => {
        expect(columnNames(reservations)).toEqual([
            "id",
            "code",
            "customer_id",
            "package_id",
            "scheduled_at",
            "pax",
            "pets",
            "occasion",
            "backdrop",
            "status",
            "package_price",
            "session_min",
            "overtime_interval_min",
            "overtime_rate",
            "started_at",
            "ended_at",
            "overtime_charge",
            "created_at",
            "updated_at",
        ]);
        expect(reservations.id.primary).toBe(true);
        expect(reservations.code.isUnique).toBe(true);
        expect(reservations.occasion.notNull).toBe(false);
        expect(reservations.startedAt.notNull).toBe(false);
        expect(reservations.endedAt.notNull).toBe(false);
        expect(reservations.status.notNull).toBe(true);
        expect(reservations.status.default).toBe("confirmed");
        expect(reservations.packagePrice.columnType).toBe("PgNumeric");
        expect(reservations.overtimeRate.columnType).toBe("PgNumeric");
        expect(reservations.overtimeCharge.columnType).toBe("PgNumeric");
        expect(reservations.overtimeCharge.default).toBe("0");
        expect(reservations.overtimeCharge.notNull).toBe(true);
        expect(reservations.scheduledAt.columnType).toBe("PgTimestamp");
    });

    it("reservation_addons has the expected columns, defaults, and composite uniqueness", () => {
        expect(columnNames(reservationAddons)).toEqual([
            "id",
            "reservation_id",
            "addon_id",
            "quantity",
            "unit_price",
            "created_at",
            "updated_at",
        ]);
        expect(reservationAddons.id.primary).toBe(true);
        expect(reservationAddons.quantity.default).toBe(1);
        expect(reservationAddons.unitPrice.columnType).toBe("PgNumeric");

        const uniqueConstraints =
            getTableConfig(reservationAddons).uniqueConstraints;
        expect(uniqueConstraints).toHaveLength(1);
        expect(uniqueConstraints[0].name).toBe(
            "reservation_addons_reservation_id_addon_id_unique",
        );
        expect(
            uniqueConstraints[0].columns.map((candidate) => candidate.name),
        ).toEqual(["reservation_id", "addon_id"]);
    });

    it("payments has the expected columns and nullability", () => {
        expect(columnNames(payments)).toEqual([
            "id",
            "reservation_id",
            "staff_id",
            "method",
            "amount",
            "reference_no",
            "paid_at",
            "created_at",
            "updated_at",
        ]);
        expect(payments.id.primary).toBe(true);
        expect(payments.amount.columnType).toBe("PgNumeric");
        expect(payments.referenceNo.notNull).toBe(false);
        expect(payments.paidAt.notNull).toBe(true);
        expect(payments.paidAt.columnType).toBe("PgTimestamp");
    });

    it("payment_reversals allows one reversal per payment", () => {
        expect(columnNames(paymentReversals)).toEqual([
            "id",
            "payment_id",
            "staff_id",
            "reason",
            "reversed_at",
            "created_at",
        ]);
        expect(paymentReversals.paymentId.isUnique).toBe(true);
        expect(paymentReversals.reason.notNull).toBe(true);
        expect(paymentReversals.reversedAt.notNull).toBe(true);
    });

    it("staff has the expected columns, uniqueness, and defaults", () => {
        expect(columnNames(staff)).toEqual([
            "id",
            "auth_user_id",
            "full_name",
            "email",
            "role",
            "is_active",
            "created_at",
            "updated_at",
        ]);
        expect(staff.id.primary).toBe(true);
        expect(staff.authUserId.notNull).toBe(false);
        expect(staff.authUserId.isUnique).toBe(true);
        expect(staff.email.isUnique).toBe(true);
        expect(staff.role.notNull).toBe(true);
        expect(staff.isActive.default).toBe(true);
        expect(foreignKeysOf(staff)).toEqual([
            {
                columns: ["auth_user_id"],
                foreignTable: "users",
                foreignColumns: ["id"],
                onDelete: "set null",
            },
        ]);
    });

    it("audit_logs has the expected columns and nullable fields", () => {
        expect(columnNames(auditLogs)).toEqual([
            "id",
            "staff_id",
            "action",
            "table_name",
            "record_id",
            "old_values",
            "new_values",
            "ip_address",
            "created_at",
        ]);
        expect(auditLogs.id.primary).toBe(true);
        expect(auditLogs.staffId.notNull).toBe(false);
        expect(auditLogs.recordId.notNull).toBe(false);
        expect(auditLogs.oldValues.columnType).toBe("PgJsonb");
        expect(auditLogs.newValues.columnType).toBe("PgJsonb");
        expect(auditLogs.oldValues.notNull).toBe(false);
        expect(auditLogs.newValues.notNull).toBe(false);
        expect(auditLogs.ipAddress.notNull).toBe(false);
        expect(auditLogs.action.notNull).toBe(true);
        expect(auditLogs.tableName.notNull).toBe(true);
        expect(auditLogs.createdAt.hasDefault).toBe(true);
    });
});

describe("Foreign keys", () => {
    it("reservations references customers and packages", () => {
        expect(foreignKeysOf(reservations)).toEqual([
            {
                columns: ["customer_id"],
                foreignTable: "customers",
                foreignColumns: ["id"],
                onDelete: "restrict",
            },
            {
                columns: ["package_id"],
                foreignTable: "packages",
                foreignColumns: ["id"],
                onDelete: "restrict",
            },
        ]);
    });

    it("reservation_addons references reservations and addons", () => {
        expect(foreignKeysOf(reservationAddons)).toEqual([
            {
                columns: ["reservation_id"],
                foreignTable: "reservations",
                foreignColumns: ["id"],
                onDelete: "cascade",
            },
            {
                columns: ["addon_id"],
                foreignTable: "addons",
                foreignColumns: ["id"],
                onDelete: "restrict",
            },
        ]);
    });

    it("payments references reservations and staff", () => {
        expect(foreignKeysOf(payments)).toEqual([
            {
                columns: ["reservation_id"],
                foreignTable: "reservations",
                foreignColumns: ["id"],
                onDelete: "restrict",
            },
            {
                columns: ["staff_id"],
                foreignTable: "staff",
                foreignColumns: ["id"],
                onDelete: "restrict",
            },
        ]);
    });

    it("payment_reversals references payments and staff", () => {
        expect(foreignKeysOf(paymentReversals)).toEqual([
            {
                columns: ["payment_id"],
                foreignTable: "payments",
                foreignColumns: ["id"],
                onDelete: "restrict",
            },
            {
                columns: ["staff_id"],
                foreignTable: "staff",
                foreignColumns: ["id"],
                onDelete: "restrict",
            },
        ]);
    });

    it("audit_logs optionally references staff", () => {
        expect(foreignKeysOf(auditLogs)).toEqual([
            {
                columns: ["staff_id"],
                foreignTable: "staff",
                foreignColumns: ["id"],
                onDelete: "set null",
            },
        ]);
    });

    it("tables without foreign keys remain independent", () => {
        expect(foreignKeysOf(customers)).toEqual([]);
        expect(foreignKeysOf(packages)).toEqual([]);
        expect(foreignKeysOf(addons)).toEqual([]);
    });
});

describe("Row Level Security", () => {
    it("is on with no policies for every table", () => {
        const tables = Object.values(schemas)
            .filter((value) => is(value, PgTable))
            .map((table) => getTableConfig(table));

        expect(tables).toHaveLength(12);
        for (const table of tables) {
            expect(table.enableRLS, table.name).toBe(true);
            expect(table.policies, table.name).toEqual([]);
        }
    });
});

describe("Indexes", () => {
    it("indexes reservation foreign keys and scheduling field", () => {
        expect(indexesOf(reservations)).toEqual([
            { name: "reservations_customer_id_idx", columns: ["customer_id"] },
            { name: "reservations_package_id_idx", columns: ["package_id"] },
            {
                name: "reservations_scheduled_at_idx",
                columns: ["scheduled_at"],
            },
        ]);
    });

    it("stops overlapping held reservations in the custom migration", () => {
        const migration = readFileSync(
            path.resolve(
                __dirname,
                "../../../drizzle/0006_reservation_hold_overlap.sql",
            ),
            "utf8",
        );
        const releasedList = RELEASED_RESERVATION_STATUSES.map(
            (status) => `'${status}'`,
        ).join(", ");
        expect(migration).toContain(
            `EXCLUDE USING gist ("reservation_hold_range"("scheduled_at") WITH &&) WHERE ("status" NOT IN (${releasedList}))`,
        );
        expect(migration).toContain(
            `interval '${STUDIO_SCHEDULE_CONFIG.bookingIntervalMinutes / 60} hour'`,
        );
        expect(STUDIO_SCHEDULE_CONFIG.bookingIntervalMinutes % 60).toBe(0);
    });

    it("indexes reservation_addons foreign keys", () => {
        expect(indexesOf(reservationAddons)).toEqual([
            {
                name: "reservation_addons_reservation_id_idx",
                columns: ["reservation_id"],
            },
            { name: "reservation_addons_addon_id_idx", columns: ["addon_id"] },
        ]);
    });

    it("indexes payment and audit log foreign keys", () => {
        expect(indexesOf(payments)).toEqual([
            {
                name: "payments_reservation_id_idx",
                columns: ["reservation_id"],
            },
            { name: "payments_staff_id_idx", columns: ["staff_id"] },
        ]);
        expect(indexesOf(paymentReversals)).toEqual([
            { name: "payment_reversals_staff_id_idx", columns: ["staff_id"] },
        ]);
        expect(indexesOf(auditLogs)).toEqual([
            { name: "audit_logs_staff_id_idx", columns: ["staff_id"] },
        ]);
    });

    it("has no extra indexes on reference tables", () => {
        expect(indexesOf(customers)).toEqual([]);
        expect(indexesOf(packages)).toEqual([]);
        expect(indexesOf(addons)).toEqual([]);
        expect(indexesOf(staff)).toEqual([]);
    });
});

describe("Database-level schema purity", () => {
    it("does not place Zod or DTO definitions on Drizzle table objects", () => {
        for (const table of [
            customers,
            packages,
            addons,
            reservations,
            reservationAddons,
            payments,
            staff,
            auditLogs,
        ]) {
            expect(Object.keys(table)).not.toContain("CreateDTO");
            expect(Object.keys(table)).not.toContain("UpdateDTO");
            expect(Object.keys(table)).not.toContain("ResponseDTO");
        }
    });

    it("keeps column lookup sanity checks on the expected default columns", () => {
        expect(column(customers, "id").primary).toBe(true);
        expect(column(reservations, "code").isUnique).toBe(true);
        expect(column(staff, "email").isUnique).toBe(true);
    });
});
