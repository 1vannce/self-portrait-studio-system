import "server-only";

import { asc, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { packages } from "@/db/schemas";
import {
    PackageStateDTO,
    ResponsePackageDTO,
    UpdatePackageDTO,
    UpdatePackageOvertimeDTO,
    uuidSchema,
    type PackageStateDTO as PackageState,
    type UpdatePackageDTO as UpdatePackageInput,
    type UpdatePackageOvertimeInput,
} from "@/schemas";
import { insertAuditLogRepo } from "../audit-log/audit-log.repository";
import { applyPackageUpdate } from "./package.rules";

export type PackageMutationContext = {
    actorId: string | null;
    ipAddress?: string | null;
};

const defaultMutationContext: PackageMutationContext = { actorId: null };

function parsePackageRecord(row: unknown): ResponsePackageDTO {
    return ResponsePackageDTO.parse(row);
}

function toAuditValues(row: ResponsePackageDTO): Record<string, unknown> {
    return {
        id: row.id,
        name: row.name,
        inclusions: row.inclusions,
        isQuoteOnly: row.isQuoteOnly,
        price: row.price,
        maxPax: row.maxPax,
        includedPax: row.includedPax,
        sessionMin: row.sessionMin,
        selectionMin: row.selectionMin,
        overtimeIntervalMin: row.overtimeIntervalMin,
        overtimeRate: row.overtimeRate,
        isActive: row.isActive,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
    };
}

export async function insertPackageRepo(
    packageData: PackageState,
    context: PackageMutationContext = defaultMutationContext,
): Promise<ResponsePackageDTO> {
    const input = PackageStateDTO.parse(packageData);
    const db = getDb();

    return db.transaction(async (tx) => {
        const [row] = await tx.insert(packages).values(input).returning();
        const packageRow = parsePackageRecord(row);

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "create",
                tableName: "packages",
                recordId: packageRow.id,
                oldValues: null,
                newValues: toAuditValues(packageRow),
                ipAddress: context.ipAddress ?? null,
            },
            tx,
        );

        return packageRow;
    });
}

export async function getAllPackagesRepo(
    limit?: number,
    offset?: number,
): Promise<ResponsePackageDTO[]> {
    const db = getDb();
    let rows: ResponsePackageDTO[];

    if (limit !== undefined) {
        let queryOffset = 0;
        if (offset !== undefined) {
            queryOffset = offset;
        }

        const selected = await db
            .select()
            .from(packages)
            .orderBy(asc(packages.name))
            .limit(limit)
            .offset(queryOffset);
        rows = selected.map(parsePackageRecord);
    } else {
        const selected = await db
            .select()
            .from(packages)
            .orderBy(asc(packages.name));
        rows = selected.map(parsePackageRecord);
    }

    return rows;
}

export async function getActivePackagesRepo(
    limit?: number,
    offset?: number,
): Promise<ResponsePackageDTO[]> {
    const db = getDb();
    let rows: ResponsePackageDTO[];

    if (limit !== undefined) {
        let queryOffset = 0;
        if (offset !== undefined) {
            queryOffset = offset;
        }

        const selected = await db
            .select()
            .from(packages)
            .where(eq(packages.isActive, true))
            .orderBy(asc(packages.name))
            .limit(limit)
            .offset(queryOffset);
        rows = selected.map(parsePackageRecord);
    } else {
        const selected = await db
            .select()
            .from(packages)
            .where(eq(packages.isActive, true))
            .orderBy(asc(packages.name));
        rows = selected.map(parsePackageRecord);
    }

    return rows;
}

export async function getPackageByIdRepo(
    id: string,
): Promise<ResponsePackageDTO | null> {
    const packageId = uuidSchema.parse(id);
    const db = getDb();
    const [found] = await db
        .select()
        .from(packages)
        .where(eq(packages.id, packageId))
        .limit(1);

    if (!found) {
        return null;
    }

    return parsePackageRecord(found);
}

export async function updatePackageRepo(
    id: string,
    packageData: UpdatePackageInput,
    context: PackageMutationContext = defaultMutationContext,
): Promise<ResponsePackageDTO | null> {
    const packageId = uuidSchema.parse(id);
    const input = UpdatePackageDTO.parse(packageData);
    const db = getDb();

    return db.transaction(async (tx) => {
        const [existingRow] = await tx
            .select()
            .from(packages)
            .where(eq(packages.id, packageId))
            .limit(1)
            .for("update");

        if (!existingRow) {
            return null;
        }

        const existing = parsePackageRecord(existingRow);
        const existingState = PackageStateDTO.parse(existing);
        const nextState = applyPackageUpdate(existingState, input);

        const [updatedRow] = await tx
            .update(packages)
            .set({ ...nextState, updatedAt: new Date() })
            .where(eq(packages.id, packageId))
            .returning();

        if (!updatedRow) {
            return null;
        }

        const updated = parsePackageRecord(updatedRow);
        let auditAction: "update" | "deactivate" = "update";

        if (existing.isActive && !updated.isActive) {
            auditAction = "deactivate";
        }

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: auditAction,
                tableName: "packages",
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

export async function updatePackageOvertimeRuleRepo(
    overtimeData: UpdatePackageOvertimeInput,
    context: PackageMutationContext = defaultMutationContext,
): Promise<ResponsePackageDTO[]> {
    const input = UpdatePackageOvertimeDTO.parse(overtimeData);
    const db = getDb();

    return db.transaction(async (tx) => {
        const existingRows = await tx
            .select()
            .from(packages)
            .orderBy(asc(packages.name))
            .for("update");

        if (existingRows.length === 0) {
            return [];
        }

        const existingPackages = existingRows.map(parsePackageRecord);
        const updatedAt = new Date();
        const updatedPackages: ResponsePackageDTO[] = [];

        for (const existing of existingPackages) {
            if (
                existing.overtimeRate === input.overtimeRate &&
                existing.overtimeIntervalMin === input.overtimeIntervalMin
            ) {
                updatedPackages.push(existing);
                continue;
            }

            const [updatedRow] = await tx
                .update(packages)
                .set({
                    overtimeRate: input.overtimeRate,
                    overtimeIntervalMin: input.overtimeIntervalMin,
                    updatedAt,
                })
                .where(eq(packages.id, existing.id))
                .returning();

            if (!updatedRow) {
                throw new Error("Unable to update the package overtime rule.");
            }

            const updated = parsePackageRecord(updatedRow);

            await insertAuditLogRepo(
                {
                    staffId: context.actorId,
                    action: "update",
                    tableName: "packages",
                    recordId: updated.id,
                    oldValues: toAuditValues(existing),
                    newValues: toAuditValues(updated),
                    ipAddress: context.ipAddress ?? null,
                },
                tx,
            );

            updatedPackages.push(updated);
        }

        return updatedPackages;
    });
}

export async function deactivatePackageRepo(
    id: string,
    context: PackageMutationContext = defaultMutationContext,
): Promise<ResponsePackageDTO | null> {
    const packageId = uuidSchema.parse(id);
    const db = getDb();

    return db.transaction(async (tx) => {
        const [existingRow] = await tx
            .select()
            .from(packages)
            .where(eq(packages.id, packageId))
            .limit(1)
            .for("update");

        if (!existingRow) {
            return null;
        }

        const existing = parsePackageRecord(existingRow);

        if (!existing.isActive) {
            return existing;
        }

        const [deactivatedRow] = await tx
            .update(packages)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(packages.id, packageId))
            .returning();

        if (!deactivatedRow) {
            return null;
        }

        const deactivated = parsePackageRecord(deactivatedRow);

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "deactivate",
                tableName: "packages",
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
