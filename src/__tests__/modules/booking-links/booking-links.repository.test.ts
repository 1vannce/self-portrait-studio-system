import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => ({
    update: vi.fn(),
    transaction: vi.fn(),
}));

vi.mock("@/db", () => ({
    getDb: () => ({
        update: dbMocks.update,
        transaction: dbMocks.transaction,
    }),
}));

import { messengerContacts } from "@/db/schemas";

import {
    insertBookingLinkRepo,
    markBookingLinkUsedRepo,
} from "@/modules/booking-links/booking-links.repository";

const now = new Date("2026-12-17T04:00:00.000Z");

function updateChain(returned: unknown[]) {
    const returning = vi.fn().mockResolvedValue(returned);
    const where = vi.fn(() => ({ returning }));
    const set = vi.fn(() => ({ where }));
    return { update: vi.fn(() => ({ set })), set, where };
}

describe("Booking link repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("marks an open link used and reports success", async () => {
        const tx = updateChain([{ id: "link" }]);

        await expect(
            markBookingLinkUsedRepo("link", now, tx as never),
        ).resolves.toBe(true);
        expect(tx.set).toHaveBeenCalledWith({ usedAt: now });
    });

    it("reports failure when the link was already used or expired", async () => {
        const tx = updateChain([]);

        await expect(
            markBookingLinkUsedRepo("link", now, tx as never),
        ).resolves.toBe(false);
    });

    it("locks the customer, then revokes earlier open links, then inserts", async () => {
        const order: string[] = [];
        const tx = {
            select: vi.fn(() => ({
                from: () => ({
                    where: () => ({
                        for: (mode: string) => {
                            order.push(`lock:${mode}`);
                            return Promise.resolve([{ id: "customer" }]);
                        },
                    }),
                }),
            })),
            update: vi.fn(() => ({
                set: (values: unknown) => ({
                    where: () => {
                        order.push(`revoke:${JSON.stringify(values)}`);
                        return Promise.resolve();
                    },
                }),
            })),
            insert: vi.fn(() => ({
                values: () => {
                    order.push("insert");
                    return Promise.resolve();
                },
            })),
        };
        dbMocks.transaction.mockImplementation(
            (run: (tx: unknown) => unknown) => run(tx),
        );

        await insertBookingLinkRepo({
            customerId: "11111111-1111-4111-8111-111111111111",
            tokenHash: "hash",
            expiresAt: now,
            createdByStaffId: null,
            now,
        });

        expect(order).toEqual([
            "lock:update",
            `revoke:${JSON.stringify({ revokedAt: now })}`,
            "insert",
        ]);
    });

    it("locks the Messenger contact, revokes its open links, then inserts a contact link", async () => {
        const order: string[] = [];
        let insertedValues: unknown;
        const tx = {
            select: vi.fn(() => ({
                from: (table: unknown) => ({
                    where: () => ({
                        for: (mode: string) => {
                            order.push(
                                `${table === messengerContacts ? "contact" : "customer"}:${mode}`,
                            );
                            return Promise.resolve([{ id: "contact" }]);
                        },
                    }),
                }),
            })),
            update: vi.fn(() => ({
                set: (values: unknown) => ({
                    where: () => {
                        order.push(`revoke:${JSON.stringify(values)}`);
                        return Promise.resolve();
                    },
                }),
            })),
            insert: vi.fn(() => ({
                values: (values: unknown) => {
                    insertedValues = values;
                    order.push("insert");
                    return Promise.resolve();
                },
            })),
        };
        dbMocks.transaction.mockImplementation(
            (run: (tx: unknown) => unknown) => run(tx),
        );

        await insertBookingLinkRepo({
            messengerContactId: "11111111-1111-4111-8111-111111111111",
            tokenHash: "hash",
            expiresAt: now,
            createdByStaffId: null,
            now,
        });

        expect(order).toEqual([
            "contact:update",
            `revoke:${JSON.stringify({ revokedAt: now })}`,
            "insert",
        ]);
        expect(insertedValues).toEqual(
            expect.objectContaining({
                messengerContactId: "11111111-1111-4111-8111-111111111111",
            }),
        );
        expect(insertedValues).not.toHaveProperty("customerId");
    });

    it("refuses to issue a link for a customer that does not exist", async () => {
        const tx = {
            select: () => ({
                from: () => ({
                    where: () => ({ for: () => Promise.resolve([]) }),
                }),
            }),
            insert: vi.fn(),
        };
        dbMocks.transaction.mockImplementation(
            (run: (tx: unknown) => unknown) => run(tx),
        );

        await expect(
            insertBookingLinkRepo({
                customerId: "11111111-1111-4111-8111-111111111111",
                tokenHash: "hash",
                expiresAt: now,
                createdByStaffId: null,
                now,
            }),
        ).rejects.toMatchObject({ code: "NOT_FOUND" });
        expect(tx.insert).not.toHaveBeenCalled();
    });
});
