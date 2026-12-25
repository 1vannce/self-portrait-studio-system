import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => ({
    select: vi.fn(),
}));

vi.mock("@/db", () => ({
    getDb: () => ({ select: dbMocks.select }),
}));

import {
    getReservationByCodeRepo,
    getReservationByIdRepo,
    listConfirmedStartsRepo,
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
};

function selectBuilder(result: unknown[]) {
    const builder: Record<string, unknown> = {};
    for (const method of [
        "from",
        "innerJoin",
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
    for (const result of results) {
        dbMocks.select.mockReturnValueOnce(selectBuilder(result));
    }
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

    it("returns null when a reservation code is missing", async () => {
        queueSelects([]);

        const result = await getReservationByCodeRepo("RES-MISSING");

        expect(result).toBeNull();
        expect(dbMocks.select).toHaveBeenCalledTimes(1);
    });

    it("lists only confirmed starts, with the end of the range left out", async () => {
        const builder = selectBuilder([{ id: reservationId, scheduledAt }]);
        dbMocks.select.mockReturnValueOnce(builder);
        const from = new Date("2026-12-15T10:00:00.000Z");
        const to = new Date("2026-12-22T10:00:00.000Z");

        await expect(listConfirmedStartsRepo(from, to)).resolves.toEqual([
            { id: reservationId, scheduledAt },
        ]);

        const where = vi.mocked(builder.where as (filter: SQL) => unknown);
        const query = new PgDialect().sqlToQuery(where.mock.calls[0][0]);
        expect(query.sql).toBe(
            '("reservations"."status" = $1 and "reservations"."scheduled_at" >= $2 and "reservations"."scheduled_at" < $3)',
        );
        expect(query.params).toEqual([
            "confirmed",
            from.toISOString(),
            to.toISOString(),
        ]);
    });
});
