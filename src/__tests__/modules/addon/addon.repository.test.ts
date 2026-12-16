import { beforeEach, describe, expect, it, vi } from "vitest";

import { addons } from "@/db/schemas";

const dbMocks = vi.hoisted(() => ({
    transaction: vi.fn(),
    select: vi.fn(),
}));

const auditMock = vi.hoisted(() => vi.fn());

vi.mock("@/db", () => ({
    getDb: () => ({
        transaction: dbMocks.transaction,
        select: dbMocks.select,
    }),
}));

vi.mock("@/modules/audit-log/audit-log.repository", () => ({
    insertAuditLogRepo: auditMock,
}));

import {
    deactivateAddonRepo,
    getActiveAddonsRepo,
    getAddonByIdRepo,
    getAllAddonsRepo,
    insertAddonRepo,
    updateAddonRepo,
} from "@/modules/addon/addon.repository";

const addonId = "550e8400-e29b-41d4-a716-446655440000";
const actorId = "550e8400-e29b-41d4-a716-446655440002";
const timestamp = new Date("2026-12-16T02:00:00Z");

const baseAddon = {
    id: addonId,
    name: "Extra print",
    description: "One additional 4R print.",
    price: "50.00",
    unit: "piece",
    allowsQuantity: true,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

const baseState = {
    name: "Extra print",
    description: "One additional 4R print.",
    price: "50.00",
    unit: "piece",
    allowsQuantity: true,
    isActive: true,
};

function selectBuilder(result: unknown[]) {
    const builder: Record<string, unknown> = {};
    for (const method of [
        "from",
        "where",
        "orderBy",
        "limit",
        "offset",
        "for",
    ]) {
        builder[method] = vi.fn(() => builder);
    }
    builder.then = (
        resolve: (value: unknown[]) => unknown,
        reject: (reason: unknown) => unknown,
    ) => Promise.resolve(result).then(resolve, reject);
    return builder;
}

function createTx(options: {
    existing?: typeof baseAddon | null;
    inserted?: typeof baseAddon;
    updated?: typeof baseAddon | null;
}) {
    const insertedValues: unknown[] = [];
    const updatedValues: unknown[] = [];
    const selectBuilders: Array<Record<string, unknown>> = [];

    const tx = {
        select: vi.fn(() => {
            const builder = selectBuilder(
                options.existing ? [options.existing] : [],
            );
            selectBuilders.push(builder);
            return builder;
        }),
        insert: vi.fn(() => ({
            values: vi.fn((values: unknown) => {
                insertedValues.push(values);
                return {
                    returning: vi.fn(async () => [options.inserted]),
                };
            }),
        })),
        update: vi.fn(() => ({
            set: vi.fn((values: unknown) => {
                updatedValues.push(values);
                return {
                    where: vi.fn(() => ({
                        returning: vi.fn(async () => {
                            if (!options.updated) {
                                return [];
                            }

                            return [options.updated];
                        }),
                    })),
                };
            }),
        })),
        delete: vi.fn(),
    };

    return { tx, insertedValues, updatedValues, selectBuilders };
}

describe("Addon repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        auditMock.mockResolvedValue({});
    });

    it("creates an addon and its audit log in one transaction", async () => {
        const { tx, insertedValues } = createTx({ inserted: baseAddon });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await insertAddonRepo(baseState, { actorId });

        expect(result).toEqual(baseAddon);
        expect(tx.insert).toHaveBeenCalledWith(addons);
        expect(insertedValues[0]).toEqual(baseState);
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: actorId,
                action: "create",
                tableName: "addons",
                recordId: addonId,
                oldValues: null,
                newValues: expect.objectContaining({
                    id: addonId,
                    name: "Extra print",
                    price: "50.00",
                }),
            }),
            tx,
        );
    });

    it("lists all addons by name and supports pagination", async () => {
        const builder = selectBuilder([baseAddon]);
        dbMocks.select.mockReturnValueOnce(builder);

        const result = await getAllAddonsRepo(10, 5);

        expect(result).toEqual([baseAddon]);
        expect(builder.orderBy).toHaveBeenCalledTimes(1);
        expect(builder.limit).toHaveBeenCalledWith(10);
        expect(builder.offset).toHaveBeenCalledWith(5);
    });

    it("lists only active addons", async () => {
        const builder = selectBuilder([baseAddon]);
        dbMocks.select.mockReturnValueOnce(builder);

        const result = await getActiveAddonsRepo();

        expect(result).toEqual([baseAddon]);
        expect(builder.where).toHaveBeenCalledTimes(1);
        expect(builder.orderBy).toHaveBeenCalledTimes(1);
    });

    it("finds an addon by id and returns null when missing", async () => {
        const foundBuilder = selectBuilder([baseAddon]);
        dbMocks.select.mockReturnValueOnce(foundBuilder);

        const found = await getAddonByIdRepo(addonId);
        expect(found).toEqual(baseAddon);

        const missingBuilder = selectBuilder([]);
        dbMocks.select.mockReturnValueOnce(missingBuilder);

        const missing = await getAddonByIdRepo(addonId);
        expect(missing).toBeNull();
    });

    it("updates a locked addon, refreshes updated_at, and writes an audit log", async () => {
        const updated = { ...baseAddon, price: "75.50" };
        const { tx, updatedValues, selectBuilders } = createTx({
            existing: baseAddon,
            updated,
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updateAddonRepo(
            addonId,
            { price: 75.5 },
            { actorId },
        );

        expect(result).toEqual(updated);
        expect(selectBuilders[0].for).toHaveBeenCalledWith("update");
        expect(updatedValues[0]).toEqual(
            expect.objectContaining({
                price: "75.50",
                name: "Extra print",
                updatedAt: expect.any(Date),
            }),
        );
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: actorId,
                action: "update",
                tableName: "addons",
                recordId: addonId,
                oldValues: expect.objectContaining({ price: "50.00" }),
                newValues: expect.objectContaining({ price: "75.50" }),
            }),
            tx,
        );
    });

    it("records an update that deactivates an addon as a deactivation", async () => {
        const deactivated = { ...baseAddon, isActive: false };
        const { tx } = createTx({
            existing: baseAddon,
            updated: deactivated,
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updateAddonRepo(
            addonId,
            { isActive: false },
            { actorId },
        );

        expect(result).toEqual(deactivated);
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "deactivate",
                oldValues: expect.objectContaining({ isActive: true }),
                newValues: expect.objectContaining({ isActive: false }),
            }),
            tx,
        );
    });

    it("returns null and skips the audit log when updating a missing addon", async () => {
        const { tx } = createTx({ existing: null });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updateAddonRepo(
            addonId,
            { name: "Updated add-on" },
            { actorId },
        );

        expect(result).toBeNull();
        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });

    it("deactivates an addon instead of deleting it and writes an audit log", async () => {
        const deactivated = { ...baseAddon, isActive: false };
        const { tx, updatedValues } = createTx({
            existing: baseAddon,
            updated: deactivated,
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await deactivateAddonRepo(addonId, { actorId });

        expect(result).toEqual(deactivated);
        expect(updatedValues[0]).toEqual(
            expect.objectContaining({
                isActive: false,
                updatedAt: expect.any(Date),
            }),
        );
        expect(tx.delete).not.toHaveBeenCalled();
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: actorId,
                action: "deactivate",
                tableName: "addons",
                recordId: addonId,
                oldValues: expect.objectContaining({ isActive: true }),
                newValues: expect.objectContaining({ isActive: false }),
            }),
            tx,
        );
    });

    it("returns an inactive addon without a duplicate audit entry", async () => {
        const inactiveAddon = { ...baseAddon, isActive: false };
        const { tx } = createTx({ existing: inactiveAddon });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await deactivateAddonRepo(addonId, { actorId });

        expect(result).toEqual(inactiveAddon);
        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });

    it("returns null when deactivating a missing addon", async () => {
        const { tx } = createTx({ existing: null });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await deactivateAddonRepo(addonId, { actorId });

        expect(result).toBeNull();
        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });
});
