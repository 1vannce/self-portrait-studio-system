import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const dbMocks = vi.hoisted(() => ({
    select: vi.fn(),
}));

vi.mock("@/db", () => ({
    getDb: () => ({ select: dbMocks.select }),
}));

import { paymentReversals } from "@/db/schemas";
import {
    getReservationByCodeRepo,
    getReservationByIdRepo,
    listReservationsRepo,
} from "@/modules/reservations/reservation.repository";

const reservationId = "550e8400-e29b-41d4-a716-446655440000";
const otherReservationId = "550e8400-e29b-41d4-a716-446655440010";
const customerId = "550e8400-e29b-41d4-a716-446655440001";
const packageId = "550e8400-e29b-41d4-a716-446655440002";
const addonId = "550e8400-e29b-41d4-a716-446655440003";
const staffId = "550e8400-e29b-41d4-a716-446655440004";
const timestamp = new Date("2026-12-18T02:00:00Z");
const scheduledAt = new Date("2026-12-20T01:00:00Z");

function reservationBase(
    id: string,
    code: string,
    overrides: Record<string, unknown> = {},
) {
    return {
        id,
        code,
        customerId,
        packageId,
        scheduledAt,
        pax: 2,
        pets: 0,
        occasion: "Birthday",
        backdrop: "brown",
        status: "confirmed",
        packagePrice: "500.00",
        sessionMin: 60,
        overtimeIntervalMin: 15,
        overtimeRate: "150.00",
        startedAt: null,
        endedAt: null,
        overtimeCharge: "0.00",
        createdAt: timestamp,
        updatedAt: timestamp,
        customerName: "Juan dela Cruz",
        packageName: "Solo/Duo",
        ...overrides,
    };
}

const addonRow = {
    id: "550e8400-e29b-41d4-a716-446655440020",
    reservationId,
    addonId,
    name: "Extra print",
    quantity: 2,
    unitPrice: "40.00",
    createdAt: timestamp,
    updatedAt: timestamp,
};

const paymentRow = {
    id: "550e8400-e29b-41d4-a716-446655440030",
    reservationId,
    staffId,
    method: "cash",
    amount: "100.00",
    referenceNo: null,
    paidAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    reversal: null,
};

function selectBuilder(result: unknown[]) {
    const builder: Record<string, unknown> = {};
    for (const method of [
        "from",
        "innerJoin",
        "leftJoin",
        "where",
        "orderBy",
        "limit",
    ]) {
        builder[method] = vi.fn(() => builder);
    }
    builder.then = (
        resolve: (value: unknown[]) => unknown,
        reject: (reason: unknown) => unknown,
    ) => Promise.resolve(result).then(resolve, reject);
    return builder;
}

function queueSelects(...results: unknown[][]) {
    const builders = results.map(selectBuilder);
    for (const builder of builders) {
        dbMocks.select.mockReturnValueOnce(builder);
    }
    return builders;
}

describe("Reservation repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("lists reservations with grouped add-ons and payments", async () => {
        const first = reservationBase(reservationId, "RES-ABC234");
        const second = reservationBase(otherReservationId, "RES-DEF567", {
            customerName: "Maria Santos",
            packageName: "Squad",
        });
        queueSelects(
            [first, second],
            [
                addonRow,
                {
                    ...addonRow,
                    id: "550e8400-e29b-41d4-a716-446655440021",
                    reservationId: otherReservationId,
                    addonId: "550e8400-e29b-41d4-a716-446655440005",
                    name: "Raw soft copies",
                    quantity: 1,
                    unitPrice: "120.00",
                },
            ],
            [paymentRow],
        );

        const result = await listReservationsRepo();

        expect(result).toHaveLength(2);
        expect(result[0]).toMatchObject({
            id: reservationId,
            customerName: "Juan dela Cruz",
            packageName: "Solo/Duo",
            addOns: [{ name: "Extra print", quantity: 2, unitPrice: "40.00" }],
            payments: [{ id: paymentRow.id, amount: "100.00" }],
        });
        expect(result[1]).toMatchObject({
            id: otherReservationId,
            customerName: "Maria Santos",
            packageName: "Squad",
            addOns: [{ name: "Raw soft copies", quantity: 1 }],
            payments: [],
        });
        expect(dbMocks.select).toHaveBeenCalledTimes(3);
    });

    it("returns an empty list without querying related rows", async () => {
        queueSelects([]);

        const result = await listReservationsRepo();

        expect(result).toEqual([]);
        expect(dbMocks.select).toHaveBeenCalledTimes(1);
    });

    it("returns one reservation by id with empty related collections", async () => {
        queueSelects(
            [reservationBase(reservationId, "RES-ABC234")],
            [],
            [],
        );

        const result = await getReservationByIdRepo(reservationId);

        expect(result).toMatchObject({
            id: reservationId,
            code: "RES-ABC234",
            addOns: [],
            payments: [],
        });
    });

    it("returns null when a reservation id is missing", async () => {
        queueSelects([]);

        const result = await getReservationByIdRepo(reservationId);

        expect(result).toBeNull();
        expect(dbMocks.select).toHaveBeenCalledTimes(1);
    });

    it("rejects an invalid reservation id before querying", async () => {
        await expect(getReservationByIdRepo("not-a-uuid")).rejects.toThrow();
        expect(dbMocks.select).not.toHaveBeenCalled();
    });

    it("returns one reservation by code", async () => {
        queueSelects(
            [reservationBase(reservationId, "RES-ABC234")],
            [addonRow],
            [paymentRow],
        );

        const result = await getReservationByCodeRepo("  RES-ABC234  ");

        expect(result).toMatchObject({
            id: reservationId,
            code: "RES-ABC234",
            addOns: [{ name: "Extra print" }],
            payments: [{ amount: "100.00" }],
        });
    });

    it("keeps a reversed payment on the reservation with its reason", async () => {
        const [, , paymentQuery] = queueSelects(
            [reservationBase(reservationId, "RES-ABC234")],
            [],
            [
                {
                    ...paymentRow,
                    reversal: { reason: "Wrong amount", reversedAt: timestamp },
                },
            ],
        );

        const result = await getReservationByIdRepo(reservationId);

        expect(result?.payments).toMatchObject([
            { amount: "100.00", reversal: { reason: "Wrong amount" } },
        ]);
        // A left join keeps the payments that have no reversal.
        const [table, on] = (paymentQuery.leftJoin as Mock).mock.calls[0];
        expect(table).toBe(paymentReversals);
        expect(new PgDialect().sqlToQuery(on).sql).toBe(
            '"payment_reversals"."payment_id" = "payments"."id"',
        );
    });

    it("returns null when a reservation code is missing", async () => {
        queueSelects([]);

        const result = await getReservationByCodeRepo("RES-MISSING");

        expect(result).toBeNull();
        expect(dbMocks.select).toHaveBeenCalledTimes(1);
    });
});
