import "server-only";

import { asc, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { addons } from "@/db/schemas";
import {
    AddonStateDTO,
    ResponseAddonDTO,
    UpdateAddonDTO,
    uuidSchema,
    type AddonStateDTO as AddonState,
    type UpdateAddonInput,
} from "@/schemas";
import { insertAuditLogRepo } from "../audit-log/audit-log.repository";
import { applyAddonUpdate } from "./addon.rules";

export type AddonMutationContext = {
    actorId: string | null;
    ipAddress?: string | null;
};

const defaultMutationContext: AddonMutationContext = { actorId: null };

function parseAddonRecord(row: unknown): ResponseAddonDTO {
    return ResponseAddonDTO.parse(row);
}

function toAuditValues(row: ResponseAddonDTO): Record<string, unknown> {
    return {
        id: row.id,
        name: row.name,
        description: row.description,
        price: row.price,
        unit: row.unit,
        allowsQuantity: row.allowsQuantity,
        isActive: row.isActive,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
    };
}

export async function insertAddonRepo(
    addonData: AddonState,
    context: AddonMutationContext = defaultMutationContext,
): Promise<ResponseAddonDTO> {
    const input = AddonStateDTO.parse(addonData);
    const db = getDb();

    return db.transaction(async (tx) => {
        const [row] = await tx.insert(addons).values(input).returning();
        const addonRow = parseAddonRecord(row);

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "create",
                tableName: "addons",
                recordId: addonRow.id,
                oldValues: null,
                newValues: toAuditValues(addonRow),
                ipAddress: context.ipAddress ?? null,
            },
            tx,
        );

        return addonRow;
    });
}

export async function getAllAddonsRepo(
    limit?: number,
    offset?: number,
): Promise<ResponseAddonDTO[]> {
    const db = getDb();

    if (limit === undefined) {
        const selected = await db
            .select()
            .from(addons)
            .orderBy(asc(addons.name));

        return selected.map(parseAddonRecord);
    }

    let queryOffset = 0;
    if (offset !== undefined) {
        queryOffset = offset;
    }

    const selected = await db
        .select()
        .from(addons)
        .orderBy(asc(addons.name))
        .limit(limit)
        .offset(queryOffset);

    return selected.map(parseAddonRecord);
}

export async function getActiveAddonsRepo(
    limit?: number,
    offset?: number,
): Promise<ResponseAddonDTO[]> {
    const db = getDb();

    if (limit === undefined) {
        const selected = await db
            .select()
            .from(addons)
            .where(eq(addons.isActive, true))
            .orderBy(asc(addons.name));

        return selected.map(parseAddonRecord);
    }

    let queryOffset = 0;
    if (offset !== undefined) {
        queryOffset = offset;
    }

    const selected = await db
        .select()
        .from(addons)
        .where(eq(addons.isActive, true))
        .orderBy(asc(addons.name))
        .limit(limit)
        .offset(queryOffset);

    return selected.map(parseAddonRecord);
}

export async function getAddonByIdRepo(
    id: string,
): Promise<ResponseAddonDTO | null> {
    const addonId = uuidSchema.parse(id);
    const db = getDb();
    const [found] = await db
        .select()
        .from(addons)
        .where(eq(addons.id, addonId))
        .limit(1);

    if (!found) {
        return null;
    }

    return parseAddonRecord(found);
}

export async function updateAddonRepo(
    id: string,
    addonData: UpdateAddonInput,
    context: AddonMutationContext = defaultMutationContext,
): Promise<ResponseAddonDTO | null> {
    const addonId = uuidSchema.parse(id);
    const input = UpdateAddonDTO.parse(addonData);
    const db = getDb();

    return db.transaction(async (tx) => {
        const [existingRow] = await tx
            .select()
            .from(addons)
            .where(eq(addons.id, addonId))
            .limit(1)
            .for("update");

        if (!existingRow) {
            return null;
        }

        const existing = parseAddonRecord(existingRow);
        const existingState = AddonStateDTO.parse(existing);
        const nextState = applyAddonUpdate(existingState, input);

        const [updatedRow] = await tx
            .update(addons)
            .set({ ...nextState, updatedAt: new Date() })
            .where(eq(addons.id, addonId))
            .returning();

        if (!updatedRow) {
            return null;
        }

        const updated = parseAddonRecord(updatedRow);
        let auditAction: "update" | "deactivate" = "update";

        if (existing.isActive && !updated.isActive) {
            auditAction = "deactivate";
        }

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: auditAction,
                tableName: "addons",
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

export async function deactivateAddonRepo(
    id: string,
    context: AddonMutationContext = defaultMutationContext,
): Promise<ResponseAddonDTO | null> {
    const addonId = uuidSchema.parse(id);
    const db = getDb();

    return db.transaction(async (tx) => {
        const [existingRow] = await tx
            .select()
            .from(addons)
            .where(eq(addons.id, addonId))
            .limit(1)
            .for("update");

        if (!existingRow) {
            return null;
        }

        const existing = parseAddonRecord(existingRow);

        if (!existing.isActive) {
            return existing;
        }

        const [deactivatedRow] = await tx
            .update(addons)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(addons.id, addonId))
            .returning();

        if (!deactivatedRow) {
            return null;
        }

        const deactivated = parseAddonRecord(deactivatedRow);

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "deactivate",
                tableName: "addons",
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
