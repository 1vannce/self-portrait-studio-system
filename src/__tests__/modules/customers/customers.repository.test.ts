import { beforeEach, describe, expect, it, vi } from "vitest";

import { customers } from "@/db/schemas";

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
    getAllCustomersRepo,
    getCustomerByIdRepo,
    getCustomerByMobileRepo,
    insertCustomerRepo,
    updateCustomerRepo,
} from "@/modules/customers/customers.repository";

const customerId = "550e8400-e29b-41d4-a716-446655440000";
const actorId = "550e8400-e29b-41d4-a716-446655440002";
const timestamp = new Date("2026-12-16T02:00:00Z");

const baseCustomer = {
    id: customerId,
    fullName: "Juan dela Cruz",
    email: "juan.delacruz@example.com",
    mobile: "09171234567",
    createdAt: timestamp,
    updatedAt: timestamp,
};

function selectBuilder(result: unknown[]) {
    const builder: Record<string, unknown> = {};
    for (const method of [
        "from",
        "where",
        "orderBy",
        "limit",
        "offset",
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
    existing?: typeof baseCustomer | null;
    inserted?: typeof baseCustomer;
    updated?: typeof baseCustomer | null;
}) {
    const insertedValues: unknown[] = [];
    const updatedValues: unknown[] = [];

    const tx = {
        select: vi.fn(() =>
            selectBuilder(options.existing ? [options.existing] : []),
        ),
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
    };

    return { tx, insertedValues, updatedValues };
}

describe("Customer repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        auditMock.mockResolvedValue({});
    });

    it("creates a normalized customer and its audit log in one transaction", async () => {
        const { tx, insertedValues } = createTx({ inserted: baseCustomer });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await insertCustomerRepo(
            {
                fullName: "  Juan dela Cruz  ",
                email: "juan.delacruz@example.com",
                mobile: " 0917 123 4567 ",
            },
            { actorId },
        );

        expect(result).toEqual(baseCustomer);
        expect(tx.insert).toHaveBeenCalledWith(customers);
        expect(insertedValues[0]).toEqual({
            fullName: "Juan dela Cruz",
            email: "juan.delacruz@example.com",
            mobile: "09171234567",
        });
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: actorId,
                action: "create",
                tableName: "customers",
                recordId: customerId,
                oldValues: null,
                newValues: expect.objectContaining({
                    id: customerId,
                    mobile: "09171234567",
                }),
            }),
            tx,
        );
    });

    it("lists customers ordered by full name and supports pagination", async () => {
        const builder = selectBuilder([baseCustomer]);
        dbMocks.select.mockReturnValueOnce(builder);

        const result = await getAllCustomersRepo(10, 5);

        expect(result).toEqual([baseCustomer]);
        expect(builder.orderBy).toHaveBeenCalledTimes(1);
        expect(builder.limit).toHaveBeenCalledWith(10);
        expect(builder.offset).toHaveBeenCalledWith(5);
    });

    it("finds a customer by id", async () => {
        const builder = selectBuilder([baseCustomer]);
        dbMocks.select.mockReturnValueOnce(builder);

        const result = await getCustomerByIdRepo(customerId);

        expect(result).toEqual(baseCustomer);
    });

    it("normalizes mobile before looking up a customer", async () => {
        const builder = selectBuilder([baseCustomer]);
        dbMocks.select.mockReturnValueOnce(builder);

        const result = await getCustomerByMobileRepo(" +63 917 123 4567 ");

        expect(result).toEqual(baseCustomer);
        expect(builder.where).toHaveBeenCalledTimes(1);
    });

    it("updates a customer, refreshes updated_at, and writes an audit log", async () => {
        const updated = {
            ...baseCustomer,
            fullName: "Juan Cruz",
        };
        const { tx, updatedValues } = createTx({
            existing: baseCustomer,
            updated,
        });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updateCustomerRepo(
            customerId,
            { fullName: "  Juan Cruz  " },
            { actorId },
        );

        expect(result).toEqual(updated);
        expect(updatedValues[0]).toEqual(
            expect.objectContaining({
                fullName: "Juan Cruz",
                updatedAt: expect.any(Date),
            }),
        );
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: actorId,
                action: "update",
                tableName: "customers",
                recordId: customerId,
                oldValues: expect.objectContaining({
                    fullName: "Juan dela Cruz",
                }),
                newValues: expect.objectContaining({ fullName: "Juan Cruz" }),
            }),
            tx,
        );
    });

    it("returns null and skips the audit log when updating a missing customer", async () => {
        const { tx } = createTx({ existing: null });
        dbMocks.transaction.mockImplementationOnce(async (callback) =>
            callback(tx),
        );

        const result = await updateCustomerRepo(customerId, {
            fullName: "Juan Cruz",
        });

        expect(result).toBeNull();
        expect(tx.update).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });
});
