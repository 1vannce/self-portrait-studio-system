import { beforeEach, describe, expect, it, vi } from "vitest";

import { packages } from "@/db/schemas";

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
    deactivatePackageRepo,
    getAllPackagesRepo,
    getActivePackagesRepo,
    getPackageByIdRepo,
    insertPackageRepo,
    updatePackageOvertimeRuleRepo,
    updatePackageRepo,
} from "@/modules/package/package.repository";

const packageId = "550e8400-e29b-41d4-a716-446655440000";
const actorId = "550e8400-e29b-41d4-a716-446655440002";
const timestamp = new Date("2026-12-16T02:00:00Z");

const basePackage = {
    id: packageId,
    name: "Solo/Duo",
    inclusions: "2 prints, 5 soft copies",
    isQuoteOnly: false,
    price: "500.00",
    maxPax: 8,
    includedPax: 1,
    sessionMin: 15,
    selectionMin: 10,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

const baseState = {
    name: "Solo/Duo",
    inclusions: "2 prints, 5 soft copies",
    isQuoteOnly: false,
    price: "500.00",
    maxPax: 8,
    includedPax: 1,
    sessionMin: 15,
    selectionMin: 10,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
    isActive: true,
};

const quoteOnlyPackage = {
    ...basePackage,
    name: "Custom Package",
    isQuoteOnly: true,
    price: null,
    sessionMin: null,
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

function selectBuilderFor(result: unknown[]) {
    return selectBuilder(result);
}

function createTx(options: {
    existing?: typeof basePackage | typeof quoteOnlyPackage | null;
    inserted?: typeof basePackage | typeof quoteOnlyPackage;
    updated?: typeof basePackage | typeof quoteOnlyPackage | null;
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
                        returning: vi.fn(async () =>
                            options.updated ? [options.updated] : [],
                        ),
                    })),
                };
            }),
        })),
        delete: vi.fn(),
    };

    return { tx, insertedValues, updatedValues, selectBuilders };
}

describe("Package repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        auditMock.mockResolvedValue({});
    });

    it("creates a fixed package and its audit log in one transaction", async () => {
        const { tx, insertedValues } = createTx({ inserted: basePackage });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await insertPackageRepo(baseState, { actorId });

        expect(result).toEqual(basePackage);
        expect(tx.insert).toHaveBeenCalledWith(packages);
        expect(insertedValues[0]).toEqual(baseState);
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: actorId,
                action: "create",
                tableName: "packages",
                recordId: packageId,
                oldValues: null,
                newValues: expect.objectContaining({
                    id: packageId,
                    isQuoteOnly: false,
                    price: "500.00",
                    sessionMin: 15,
                }),
            }),
            tx,
        );
    });

    it("creates a quote-only package with no fixed price or duration", async () => {
        const quoteState = {
            name: "Custom Package",
            inclusions: "Quote-only session",
            isQuoteOnly: true,
            price: null,
            maxPax: 8,
            includedPax: 1,
            sessionMin: null,
            selectionMin: 30,
            overtimeIntervalMin: 15,
            overtimeRate: "150.00",
            isActive: true,
        };
        const { tx, insertedValues } = createTx({
            inserted: quoteOnlyPackage,
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await insertPackageRepo(quoteState, { actorId });

        expect(result).toEqual(quoteOnlyPackage);
        expect(insertedValues[0]).toEqual(quoteState);
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "create",
                newValues: expect.objectContaining({
                    isQuoteOnly: true,
                    price: null,
                    sessionMin: null,
                }),
            }),
            tx,
        );
    });

    it("lists all packages by name and supports pagination", async () => {
        const builder = selectBuilder([basePackage, quoteOnlyPackage]);
        dbMocks.select.mockReturnValueOnce(builder);

        const result = await getAllPackagesRepo(10, 5);

        expect(result).toEqual([basePackage, quoteOnlyPackage]);
        expect(builder.orderBy).toHaveBeenCalledTimes(1);
        expect(builder.limit).toHaveBeenCalledWith(10);
        expect(builder.offset).toHaveBeenCalledWith(5);
    });

    it("lists only active packages", async () => {
        const builder = selectBuilder([basePackage]);
        dbMocks.select.mockReturnValueOnce(builder);

        const result = await getActivePackagesRepo();

        expect(result).toEqual([basePackage]);
        expect(builder.where).toHaveBeenCalledTimes(1);
        expect(builder.orderBy).toHaveBeenCalledTimes(1);
    });

    it("finds a package by id and returns null when missing", async () => {
        const foundBuilder = selectBuilder([basePackage]);
        dbMocks.select.mockReturnValueOnce(foundBuilder);

        const found = await getPackageByIdRepo(packageId);
        expect(found).toEqual(basePackage);

        const missingBuilder = selectBuilder([]);
        dbMocks.select.mockReturnValueOnce(missingBuilder);

        const missing = await getPackageByIdRepo(packageId);
        expect(missing).toBeNull();
    });

    it("updates a locked package, refreshes updated_at, and writes an audit log", async () => {
        const updated = { ...basePackage, name: "Updated Package" };
        const { tx, updatedValues, selectBuilders } = createTx({
            existing: basePackage,
            updated,
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updatePackageRepo(
            packageId,
            { name: "Updated Package" },
            { actorId },
        );

        expect(result).toEqual(updated);
        expect(selectBuilders[0].for).toHaveBeenCalledWith("update");
        expect(updatedValues[0]).toEqual(
            expect.objectContaining({
                name: "Updated Package",
                updatedAt: expect.any(Date),
            }),
        );
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: actorId,
                action: "update",
                tableName: "packages",
                recordId: packageId,
                oldValues: expect.objectContaining({ name: "Solo/Duo" }),
                newValues: expect.objectContaining({
                    name: "Updated Package",
                }),
            }),
            tx,
        );
    });

    it("clears fixed terms when switching a package to quote-only", async () => {
        const { tx, updatedValues } = createTx({
            existing: basePackage,
            updated: quoteOnlyPackage,
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updatePackageRepo(
            packageId,
            { isQuoteOnly: true },
            { actorId },
        );

        expect(result).toEqual(quoteOnlyPackage);
        expect(updatedValues[0]).toEqual(
            expect.objectContaining({
                isQuoteOnly: true,
                price: null,
                sessionMin: null,
            }),
        );
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "update",
                oldValues: expect.objectContaining({
                    isQuoteOnly: false,
                    price: "500.00",
                }),
                newValues: expect.objectContaining({
                    isQuoteOnly: true,
                    price: null,
                }),
            }),
            tx,
        );
    });

    it("rejects invalid update combinations before writing", async () => {
        const { tx } = createTx({ existing: quoteOnlyPackage });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        await expect(
            updatePackageRepo(
                packageId,
                { isQuoteOnly: false },
                { actorId },
            ),
        ).rejects.toThrow();

        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });

    it("returns null and skips the audit log when updating a missing package", async () => {
        const { tx } = createTx({ existing: null });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updatePackageRepo(
            packageId,
            { name: "Updated Package" },
            { actorId },
        );

        expect(result).toBeNull();
        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });

    it("deactivates a package instead of deleting it and writes an audit log", async () => {
        const deactivated = { ...basePackage, isActive: false };
        const { tx, updatedValues } = createTx({
            existing: basePackage,
            updated: deactivated,
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await deactivatePackageRepo(packageId, { actorId });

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
                tableName: "packages",
                recordId: packageId,
                oldValues: expect.objectContaining({ isActive: true }),
                newValues: expect.objectContaining({ isActive: false }),
            }),
            tx,
        );
    });

    it("returns an inactive package without a duplicate audit entry", async () => {
        const inactivePackage = { ...basePackage, isActive: false };
        const { tx } = createTx({ existing: inactivePackage });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await deactivatePackageRepo(packageId, { actorId });

        expect(result).toEqual(inactivePackage);
        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });

    it("returns null when deactivating a missing package", async () => {
        const { tx } = createTx({ existing: null });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await deactivatePackageRepo(packageId, { actorId });

        expect(result).toBeNull();
        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });

    it("updates overtime on every changed package and audits each change", async () => {
        const changedPackage = {
            ...basePackage,
            overtimeIntervalMin: 10,
            overtimeRate: "120.00",
        };
        const inactiveChangedPackage = {
            ...changedPackage,
            id: "550e8400-e29b-41d4-a716-446655440002",
            name: "Custom Package",
            isQuoteOnly: true,
            price: null,
            sessionMin: null,
            isActive: false,
        };
        const updatedChangedPackage = {
            ...changedPackage,
            overtimeIntervalMin: 30,
            overtimeRate: "175.50",
            updatedAt: new Date("2026-12-17T00:00:00Z"),
        };
        const updatedInactivePackage = {
            ...inactiveChangedPackage,
            overtimeIntervalMin: 30,
            overtimeRate: "175.50",
            updatedAt: new Date("2026-12-17T00:00:00Z"),
        };
        const unchangedPackage = {
            ...basePackage,
            id: "550e8400-e29b-41d4-a716-446655440003",
            name: "Already Updated",
            overtimeIntervalMin: 30,
            overtimeRate: "175.50",
        };
        const allPackages = [
            unchangedPackage,
            changedPackage,
            inactiveChangedPackage,
        ];
        const updatedRows = [updatedChangedPackage, updatedInactivePackage];
        let updateIndex = 0;
        const updatedValues: unknown[] = [];
        const selectBuilder = selectBuilderFor(allPackages);
        const tx = {
            select: vi.fn(() => selectBuilder),
            update: vi.fn(() => ({
                set: vi.fn((values: unknown) => {
                    updatedValues.push(values);
                    return {
                        where: vi.fn(() => ({
                            returning: vi.fn(async () => {
                                const row = updatedRows[updateIndex];
                                updateIndex += 1;
                                return [row];
                            }),
                        })),
                    };
                }),
            })),
            delete: vi.fn(),
        };
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updatePackageOvertimeRuleRepo(
            { overtimeIntervalMin: 30, overtimeRate: "175.50" },
            { actorId },
        );

        expect(result).toEqual([
            unchangedPackage,
            updatedChangedPackage,
            updatedInactivePackage,
        ]);
        expect(selectBuilder.for).toHaveBeenCalledWith("update");
        expect(tx.update).toHaveBeenCalledTimes(2);
        expect(updatedValues[0]).toEqual(
            expect.objectContaining({
                overtimeIntervalMin: 30,
                overtimeRate: "175.50",
                updatedAt: expect.any(Date),
            }),
        );
        expect(auditMock).toHaveBeenCalledTimes(2);
        expect(auditMock).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({
                staffId: actorId,
                action: "update",
                tableName: "packages",
                recordId: changedPackage.id,
                oldValues: expect.objectContaining({
                    overtimeIntervalMin: 10,
                    overtimeRate: "120.00",
                }),
                newValues: expect.objectContaining({
                    overtimeIntervalMin: 30,
                    overtimeRate: "175.50",
                }),
            }),
            tx,
        );
        expect(auditMock).toHaveBeenNthCalledWith(
            2,
            expect.objectContaining({
                staffId: actorId,
                action: "update",
                tableName: "packages",
                recordId: inactiveChangedPackage.id,
                oldValues: expect.objectContaining({
                    isActive: false,
                    overtimeRate: "120.00",
                }),
                newValues: expect.objectContaining({
                    overtimeIntervalMin: 30,
                    overtimeRate: "175.50",
                }),
            }),
            tx,
        );
    });

    it("skips writes and audits when every package already matches the rule", async () => {
        const selectBuilder = selectBuilderFor([basePackage, quoteOnlyPackage]);
        const tx = {
            select: vi.fn(() => selectBuilder),
            update: vi.fn(),
            delete: vi.fn(),
        };
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updatePackageOvertimeRuleRepo(
            { overtimeIntervalMin: 15, overtimeRate: "150.00" },
            { actorId },
        );

        expect(result).toEqual([basePackage, quoteOnlyPackage]);
        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });

    it("returns an empty list when the package catalog is empty", async () => {
        const tx = {
            select: vi.fn(() => selectBuilderFor([])),
            update: vi.fn(),
            delete: vi.fn(),
        };
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updatePackageOvertimeRuleRepo(
            { overtimeIntervalMin: 30, overtimeRate: "175.50" },
            { actorId },
        );

        expect(result).toEqual([]);
        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });
});
