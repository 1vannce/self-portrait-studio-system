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

    it("retires earlier open links before inserting the new one", async () => {
        const order: string[] = [];
        const tx = {
            update: vi.fn(() => ({
                set: () => ({
                    where: () => {
                        order.push("retire");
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

        expect(order).toEqual(["retire", "insert"]);
    });
});
