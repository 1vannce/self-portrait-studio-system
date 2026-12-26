import { getTableName, is } from "drizzle-orm";
import { PgDialect, PgTable } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    transaction: vi.fn(),
    lockReservationRepo: vi.fn(),
    insertAuditLogRepo: vi.fn(),
}));
vi.mock("@/db", () => ({ getDb: () => ({ transaction: mocks.transaction }) }));
vi.mock("@/modules/reservations/reservation.repository", () => ({
    lockReservationRepo: mocks.lockReservationRepo,
}));
vi.mock("@/modules/audit-log/audit-log.repository", () => ({
    insertAuditLogRepo: mocks.insertAuditLogRepo,
}));

import { paymentReversals } from "@/db/schemas";
import {
    insertPaymentRepo,
    insertPaymentReversalRepo,
} from "@/modules/payments/payment.repository";

const reservationId = "550e8400-e29b-41d4-a716-446655440000";
const paymentId = "550e8400-e29b-41d4-a716-446655440030";
const reversalId = "550e8400-e29b-41d4-a716-446655440031";
const context = {
    actorId: "550e8400-e29b-41d4-a716-446655440010",
    now: new Date("2026-12-22T04:00:00Z"),
};
const input = { paymentId, reason: "Wrong amount" };
const payment = {
    id: paymentId,
    reservationId,
    method: "cash",
    amount: "500.00",
    referenceNo: null,
};

/** A transaction whose selects return `results` in order. */
function fakeTransaction(...results: unknown[][]) {
    const joins: { table: unknown; on: unknown }[] = [];
    const wheres: unknown[] = [];
    const inserts: { table: string; values: unknown }[] = [];
    const update = vi.fn();
    const remove = vi.fn();
    const tx = {
        select: () => {
            const result = results.shift() ?? [];
            const builder: Record<string, unknown> = {};
            builder.from = () => builder;
            builder.leftJoin = (table: unknown, on: unknown) => {
                joins.push({ table, on });
                return builder;
            };
            builder.where = (condition: unknown) => {
                wheres.push(condition);
                return Promise.resolve(result);
            };
            return builder;
        },
        insert: (table: unknown) => ({
            values: (values: unknown) => {
                if (!is(table, PgTable)) {
                    throw new Error("Expected a table.");
                }
                inserts.push({ table: getTableName(table), values });
                return { returning: async () => [{ id: reversalId }] };
            },
        }),
        update,
        delete: remove,
    };
    mocks.transaction.mockImplementation((run) => run(tx));
    return { joins, wheres, inserts, update, remove };
}

describe("Payment repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.lockReservationRepo.mockResolvedValue({
            id: reservationId,
            code: "RES-ABC234",
        });
    });

    it("adds a reversal and its audit entry without touching the payment", async () => {
        const { inserts, update, remove } = fakeTransaction([payment], []);
        const check = vi.fn();

        await expect(
            insertPaymentReversalRepo(input, check, context),
        ).resolves.toBe(reservationId);

        expect(check).toHaveBeenCalledWith({ isReversed: false });
        expect(inserts).toEqual([
            {
                table: "payment_reversals",
                values: {
                    paymentId,
                    staffId: context.actorId,
                    reason: "Wrong amount",
                    reversedAt: context.now,
                },
            },
        ]);
        expect(mocks.insertAuditLogRepo).toHaveBeenCalledWith(
            expect.objectContaining({
                staffId: context.actorId,
                action: "create",
                tableName: "payment_reversals",
                recordId: reversalId,
                newValues: expect.objectContaining({
                    code: "RES-ABC234",
                    paymentId,
                    amount: "500.00",
                    reason: "Wrong amount",
                }),
            }),
            expect.anything(),
        );
        expect(update).not.toHaveBeenCalled();
        expect(remove).not.toHaveBeenCalled();
    });

    it("locks the reservation before it looks for an earlier reversal", async () => {
        const { wheres } = fakeTransaction([payment], []);
        let readsBeforeLock = -1;
        mocks.lockReservationRepo.mockImplementation(async () => {
            readsBeforeLock = wheres.length;
            return { id: reservationId, code: "RES-ABC234" };
        });

        await insertPaymentReversalRepo(input, vi.fn(), context);

        expect(mocks.lockReservationRepo).toHaveBeenCalledWith(
            expect.anything(),
            reservationId,
        );
        // Only the payment itself is read before the lock.
        expect(readsBeforeLock).toBe(1);
        expect(wheres).toHaveLength(2);
    });

    it("saves nothing when the check refuses a payment already reversed", async () => {
        const { inserts } = fakeTransaction([payment], [{ id: reversalId }]);

        await expect(
            insertPaymentReversalRepo(
                input,
                ({ isReversed }) => {
                    if (isReversed) {
                        throw new Error("already reversed");
                    }
                },
                context,
            ),
        ).rejects.toThrow("already reversed");
        expect(inserts).toEqual([]);
        expect(mocks.insertAuditLogRepo).not.toHaveBeenCalled();
    });

    it("returns null for a payment that does not exist", async () => {
        const { inserts } = fakeTransaction([]);
        await expect(
            insertPaymentReversalRepo(input, vi.fn(), context),
        ).resolves.toBeNull();
        expect(inserts).toEqual([]);
    });

    it("leaves reversed payments out of the bill for a new payment", async () => {
        const { joins, wheres } = fakeTransaction([], []);
        await insertPaymentRepo(
            {
                reservationId,
                method: "cash",
                amount: "500.00",
                expectedBalance: "500.00",
            },
            vi.fn(),
            context,
        );
        const dialect = new PgDialect();
        expect(joins).toHaveLength(1);
        expect(joins[0].table).toBe(paymentReversals);
        expect(dialect.sqlToQuery(joins[0].on as never).sql).toBe(
            '"payment_reversals"."payment_id" = "payments"."id"',
        );
        expect(dialect.sqlToQuery(wheres[1] as never).sql).toContain('"payment_reversals"."id" is null');
    });
});
