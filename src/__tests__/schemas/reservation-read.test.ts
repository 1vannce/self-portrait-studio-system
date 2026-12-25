import { describe, expect, it } from "vitest";

import { ReservationReadDTO } from "@/schemas";

const timestamp = "2026-12-20T09:00:00Z";
const uuid = "550e8400-e29b-41d4-a716-446655440000";

const validRead = {
    id: uuid,
    code: "RES-ABC234",
    customerId: uuid,
    customerName: "Juan dela Cruz",
    packageId: uuid,
    packageName: "Solo/Duo",
    scheduledAt: timestamp,
    pax: 2,
    pets: 0,
    occasion: null,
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
    addOns: [
        {
            id: uuid,
            reservationId: uuid,
            addonId: uuid,
            name: "Extra print",
            quantity: 2,
            unitPrice: "40.00",
            createdAt: timestamp,
            updatedAt: timestamp,
        },
    ],
    payments: [
        {
            id: uuid,
            reservationId: uuid,
            staffId: uuid,
            method: "cash",
            amount: "100.00",
            referenceNo: null,
            paidAt: timestamp,
            createdAt: timestamp,
            updatedAt: timestamp,
            reversal: null,
        },
    ],
};

describe("ReservationReadDTO", () => {
    it("accepts reservation rows with joined names, add-ons, and payments", () => {
        const parsed = ReservationReadDTO.parse(validRead);

        expect(parsed.customerName).toBe("Juan dela Cruz");
        expect(parsed.packageName).toBe("Solo/Duo");
        expect(parsed.addOns[0]?.name).toBe("Extra print");
        expect(parsed.payments).toHaveLength(1);
    });

    it("rejects missing joined names and malformed nested rows", () => {
        expect(
            ReservationReadDTO.safeParse({
                ...validRead,
                customerName: "",
            }).success,
        ).toBe(false);
        expect(
            ReservationReadDTO.safeParse({
                ...validRead,
                addOns: [{ ...validRead.addOns[0], name: "" }],
            }).success,
        ).toBe(false);
    });
});
