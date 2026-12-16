import "server-only";

import { and, asc, eq, sql } from "drizzle-orm";

import { getDb, type DbTransaction } from "@/db";
import { staff } from "@/db/schemas";
import { insertAuditLogRepo } from "@/modules/audit-log/audit-log.repository";
import {
    CreateStaffRecordDTO,
    ResponseStaffDTO,
    UpdateStaffDTO,
    uuidSchema,
} from "@/schemas";

import { LastActiveAdminError } from "./staff.errors";

export type StaffMutationContext = {
    actorId: string | null;
    ipAddress?: string | null;
};

export type StaffRecord = ResponseStaffDTO & {
    authUserId: string | null;
};

const StaffRecordDTO = ResponseStaffDTO.extend({
    authUserId: uuidSchema.nullable(),
});

const defaultMutationContext: StaffMutationContext = { actorId: null };

function parseStaffRecord(row: unknown): StaffRecord {
    return StaffRecordDTO.parse(row);
}

function toAuditValues(row: ResponseStaffDTO): Record<string, unknown> {
    return {
        id: row.id,
        fullName: row.fullName,
        email: row.email,
        role: row.role,
        isActive: row.isActive,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
    };
}

async function lockActiveAdmins(tx: DbTransaction) {
    return tx
        .select({ id: staff.id })
        .from(staff)
        .where(and(eq(staff.role, "admin"), eq(staff.isActive, true)))
        .orderBy(asc(staff.id))
        .for("update");
}

export async function insertStaffRepo(
    staffData: CreateStaffRecordDTO,
    context: StaffMutationContext = defaultMutationContext,
): Promise<StaffRecord> {
    const input = CreateStaffRecordDTO.parse(staffData);
    const db = getDb();

    const created = await db.transaction(async (tx) => {
        const [row] = await tx.insert(staff).values(input).returning();
        const staffRow = parseStaffRecord(row);

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "create",
                tableName: "staff",
                recordId: staffRow.id,
                oldValues: null,
                newValues: toAuditValues(staffRow),
                ipAddress: context.ipAddress ?? null,
            },
            tx,
        );

        return staffRow;
    });

    return created;
}

export async function getAllStaffRepo(): Promise<StaffRecord[]> {
    const db = getDb();
    const rows = await db.select().from(staff).orderBy(asc(staff.fullName));

    return rows.map((row) => parseStaffRecord(row));
}

export async function getStaffByIdRepo(
    id: string,
): Promise<StaffRecord | null> {
    const db = getDb();
    const [found] = await db
        .select()
        .from(staff)
        .where(eq(staff.id, id))
        .limit(1);

    return found ? parseStaffRecord(found) : null;
}

export async function getStaffByEmailRepo(
    email: string,
): Promise<StaffRecord | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const db = getDb();
    const [found] = await db
        .select()
        .from(staff)
        .where(sql`lower(${staff.email}) = ${normalizedEmail}`)
        .limit(1);

    return found ? parseStaffRecord(found) : null;
}

export async function getStaffByAuthUserIdRepo(
    authUserId: string,
): Promise<StaffRecord | null> {
    const parsedAuthUserId = uuidSchema.parse(authUserId);
    const db = getDb();
    const [found] = await db
        .select()
        .from(staff)
        .where(eq(staff.authUserId, parsedAuthUserId))
        .limit(1);

    return found ? parseStaffRecord(found) : null;
}

export async function updateStaffRepo(
    id: string,
    staffData: UpdateStaffDTO,
    context: StaffMutationContext = defaultMutationContext,
): Promise<StaffRecord | null> {
    const input = UpdateStaffDTO.parse(staffData);
    const db = getDb();

    return db.transaction(async (tx) => {
        const activeAdmins = await lockActiveAdmins(tx);
        const [existingRow] = await tx
            .select()
            .from(staff)
            .where(eq(staff.id, id))
            .limit(1);

        if (!existingRow) {
            return null;
        }

        const existing = parseStaffRecord(existingRow);
        const nextRole = input.role ?? existing.role;
        const nextIsActive = input.isActive ?? existing.isActive;
        const removesActiveAdmin =
            existing.role === "admin" &&
            existing.isActive &&
            (nextRole !== "admin" || !nextIsActive);

        if (removesActiveAdmin && activeAdmins.length <= 1) {
            throw new LastActiveAdminError();
        }

        const [updatedRow] = await tx
            .update(staff)
            .set({ ...input, updatedAt: new Date() })
            .where(eq(staff.id, id))
            .returning();

        if (!updatedRow) {
            return null;
        }

        const updated = parseStaffRecord(updatedRow);

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action:
                    existing.isActive && !updated.isActive
                        ? "deactivate"
                        : "update",
                tableName: "staff",
                recordId: updated.id,
                oldValues: toAuditValues(existing),
                newValues: toAuditValues(updated),
                ipAddress: context.ipAddress ?? null,
            },
            tx,
        );

        return updated;
    });
}

export async function deactivateStaffRepo(
    id: string,
    context: StaffMutationContext = defaultMutationContext,
): Promise<StaffRecord | null> {
    const db = getDb();

    return db.transaction(async (tx) => {
        const activeAdmins = await lockActiveAdmins(tx);
        const [existingRow] = await tx
            .select()
            .from(staff)
            .where(eq(staff.id, id))
            .limit(1);

        if (!existingRow) {
            return null;
        }

        const existing = parseStaffRecord(existingRow);

        if (
            existing.role === "admin" &&
            existing.isActive &&
            activeAdmins.length <= 1
        ) {
            throw new LastActiveAdminError();
        }

        const [deactivatedRow] = await tx
            .update(staff)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(staff.id, id))
            .returning();

        if (!deactivatedRow) {
            return null;
        }

        const deactivated = parseStaffRecord(deactivatedRow);

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "deactivate",
                tableName: "staff",
                recordId: deactivated.id,
                oldValues: toAuditValues(existing),
                newValues: toAuditValues(deactivated),
                ipAddress: context.ipAddress ?? null,
            },
            tx,
        );

        return deactivated;
    });
}
