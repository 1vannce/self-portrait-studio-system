import { beforeEach, describe, expect, it, vi } from "vitest";

import { staff } from "@/db/schemas";
import { LastActiveAdminError } from "@/modules/staff/staff.errors";

const dbMocks = vi.hoisted(() => ({
    transaction: vi.fn(),
}));

const auditMock = vi.hoisted(() => vi.fn());

vi.mock("@/db", () => ({
    getDb: () => ({ transaction: dbMocks.transaction }),
}));

vi.mock("@/modules/audit-log/audit-log.repository", () => ({
    insertAuditLogRepo: auditMock,
}));

import {
    deactivateStaffRepo,
    insertStaffRepo,
    updateStaffRepo,
} from "@/modules/staff/staff.repository";

const staffId = "550e8400-e29b-41d4-a716-446655440000";
const authUserId = "550e8400-e29b-41d4-a716-446655440003";
const otherStaffId = "550e8400-e29b-41d4-a716-446655440001";
const actorId = "550e8400-e29b-41d4-a716-446655440002";
const timestamp = new Date("2026-12-15T02:00:00Z");

const baseStaff = {
    id: staffId,
    authUserId,
    fullName: "Maria Santos",
    email: "maria@example.com",
    role: "staff" as const,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

type MockRow = Omit<typeof baseStaff, "role"> & {
    role: "staff" | "admin";
};

function selectBuilder(result: unknown[]) {
    const builder: Record<string, unknown> = {};
    for (const method of ["from", "where", "orderBy", "limit", "for"]) {
        builder[method] = vi.fn(() => builder);
    }
    builder.then = (
        resolve: (value: unknown[]) => unknown,
        reject: (reason: unknown) => unknown,
    ) => Promise.resolve(result).then(resolve, reject);
    return builder;
}

function createTx(options: {
    activeAdmins?: Array<{ id: string }>;
    existing?: MockRow | null;
    inserted?: MockRow;
    updated?: MockRow;
}) {
    const selectResults: unknown[][] = [
        options.activeAdmins ?? [],
        options.existing ? [options.existing] : [],
        options.existing ? [options.existing] : [],
    ];
    const insertedValues: unknown[] = [];
    const updatedValues: unknown[] = [];

    const tx = {
        select: vi.fn(() => selectBuilder(selectResults.shift() ?? [])),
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
                        returning: vi.fn(async () => [options.updated]),
                    })),
                };
            }),
        })),
    };

    return { tx, insertedValues, updatedValues };
}

describe("Staff repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        auditMock.mockResolvedValue({});
    });

    it("creates staff and its audit log in one transaction", async () => {
        const { tx, insertedValues } = createTx({ inserted: baseStaff });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await insertStaffRepo(
            {
                fullName: "Maria Santos",
                email: "maria@example.com",
                role: "staff",
                authUserId,
            },
            { actorId },
        );

        expect(result).toEqual(baseStaff);
        expect(tx.insert).toHaveBeenCalledWith(staff);
        expect(insertedValues[0]).toEqual({
            fullName: "Maria Santos",
            email: "maria@example.com",
            role: "staff",
            authUserId,
        });
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: actorId,
                action: "create",
                tableName: "staff",
                recordId: staffId,
                oldValues: null,
                newValues: expect.objectContaining({
                    id: staffId,
                    email: "maria@example.com",
                }),
            }),
            tx,
        );
    });

    it("prevents demoting or deactivating the last active admin", async () => {
        const admin = { ...baseStaff, role: "admin" as const };
        const { tx } = createTx({
            activeAdmins: [{ id: staffId }],
            existing: admin,
            updated: { ...admin, role: "staff" },
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        await expect(
            updateStaffRepo(staffId, { role: "staff" }, { actorId }),
        ).rejects.toBeInstanceOf(LastActiveAdminError);

        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });

    it("allows deactivating an admin when another active admin remains", async () => {
        const admin = { ...baseStaff, role: "admin" as const };
        const deactivated = { ...admin, isActive: false };
        const { tx } = createTx({
            activeAdmins: [{ id: staffId }, { id: otherStaffId }],
            existing: admin,
            updated: deactivated,
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updateStaffRepo(
            staffId,
            { isActive: false },
            { actorId },
        );

        expect(result).toEqual(deactivated);
        expect(tx.update).toHaveBeenCalledWith(staff);
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: actorId,
                action: "deactivate",
                tableName: "staff",
                recordId: staffId,
                oldValues: expect.objectContaining({ isActive: true }),
                newValues: expect.objectContaining({ isActive: false }),
            }),
            tx,
        );
    });

    it("blocks deactivating the last active admin", async () => {
        const admin = { ...baseStaff, role: "admin" as const };
        const { tx } = createTx({
            activeAdmins: [{ id: staffId }],
            existing: admin,
            updated: { ...admin, isActive: false },
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        await expect(
            deactivateStaffRepo(staffId, { actorId }),
        ).rejects.toBeInstanceOf(LastActiveAdminError);

        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });

    it("deactivates staff and writes an audit log in one transaction", async () => {
        const deactivated = { ...baseStaff, isActive: false };
        const { tx } = createTx({
            activeAdmins: [{ id: otherStaffId }],
            existing: baseStaff,
            updated: deactivated,
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await deactivateStaffRepo(staffId, { actorId });

        expect(result).toEqual(deactivated);
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: actorId,
                action: "deactivate",
                tableName: "staff",
                recordId: staffId,
                oldValues: expect.objectContaining({ isActive: true }),
                newValues: expect.objectContaining({ isActive: false }),
            }),
            tx,
        );
    });
});
