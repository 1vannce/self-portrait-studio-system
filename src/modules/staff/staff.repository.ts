import "server-only";

import { and, asc, eq, sql } from "drizzle-orm";

import { db, type DbTransaction } from "@/db";
import { staff } from "@/db/schemas";
import { insertAuditLogRepo } from "@/modules/audit-log/audit-log.repository";
import { CreateStaffDTO, ResponseStaffDTO, UpdateStaffDTO } from "@/schemas";

import { LastActiveAdminError } from "./staff.errors";

export type StaffMutationContext = {
    actorId: string | null;
    ipAddress?: string | null;
};

const defaultMutationContext: StaffMutationContext = { actorId: null };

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
    staffData: CreateStaffDTO,
    context: StaffMutationContext = defaultMutationContext,
): Promise<ResponseStaffDTO> {
    const input = CreateStaffDTO.parse(staffData);

    const created = await db.transaction(async (tx) => {
        const [row] = await tx.insert(staff).values(input).returning();
        const staffRow = ResponseStaffDTO.parse(row);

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

export async function getAllStaffRepo(): Promise<ResponseStaffDTO[]> {
    const rows = await db.select().from(staff).orderBy(asc(staff.fullName));

    return rows.map((row) => ResponseStaffDTO.parse(row));
}

export async function getStaffByIdRepo(
    id: string,
): Promise<ResponseStaffDTO | null> {
    const [found] = await db
        .select()
        .from(staff)
        .where(eq(staff.id, id))
        .limit(1);

    return found ? ResponseStaffDTO.parse(found) : null;
}

export async function getStaffByEmailRepo(
    email: string,
): Promise<ResponseStaffDTO | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const [found] = await db
        .select()
        .from(staff)
        .where(sql`lower(${staff.email}) = ${normalizedEmail}`)
        .limit(1);

    return found ? ResponseStaffDTO.parse(found) : null;
}

export async function updateStaffRepo(
    id: string,
    staffData: UpdateStaffDTO,
    context: StaffMutationContext = defaultMutationContext,
): Promise<ResponseStaffDTO | null> {
    const input = UpdateStaffDTO.parse(staffData);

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

        const existing = ResponseStaffDTO.parse(existingRow);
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

        const updated = ResponseStaffDTO.parse(updatedRow);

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
): Promise<ResponseStaffDTO | null> {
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

        const existing = ResponseStaffDTO.parse(existingRow);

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

        const deactivated = ResponseStaffDTO.parse(deactivatedRow);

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
