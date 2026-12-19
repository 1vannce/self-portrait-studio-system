import { beforeEach, describe, expect, it, vi } from "vitest";

const repoMocks = vi.hoisted(() => ({
    listReservationsRepo: vi.fn(),
    getReservationByIdRepo: vi.fn(),
    getReservationByCodeRepo: vi.fn(),
}));

vi.mock("@/modules/reservations/reservation.repository", () => repoMocks);

import {
    getReservationByCode,
    getReservationById,
    listReservations,
} from "@/modules/reservations/reservation.service";

const reservationId = "550e8400-e29b-41d4-a716-446655440000";
const timestamp = new Date("2026-12-18T02:00:00Z");

const reservationRow = {
    id: reservationId,
    code: "RES-ABC234",
    customerId: "550e8400-e29b-41d4-a716-446655440001",
    customerName: "Juan dela Cruz",
    packageId: "550e8400-e29b-41d4-a716-446655440002",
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
    addOns: [],
    payments: [],
};

describe("Reservation service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        repoMocks.listReservationsRepo.mockResolvedValue([reservationRow]);
        repoMocks.getReservationByIdRepo.mockResolvedValue(reservationRow);
        repoMocks.getReservationByCodeRepo.mockResolvedValue(reservationRow);
    });

    it("lists validated reservations", async () => {
        const result = await listReservations();

        expect(result).toEqual([reservationRow]);
    });

    it("rejects invalid read output from the repository", async () => {
        repoMocks.listReservationsRepo.mockResolvedValueOnce([
            { ...reservationRow, customerName: "" },
        ]);

        await expect(listReservations()).rejects.toThrow();
    });

    it("normalizes an id before reading one reservation", async () => {
        const result = await getReservationById(reservationId);

        expect(result).toEqual(reservationRow);
        expect(repoMocks.getReservationByIdRepo).toHaveBeenCalledWith(
            reservationId,
        );
    });

    it("rejects an invalid reservation id without querying", async () => {
        await expect(getReservationById("bad-id")).rejects.toThrow();
        expect(repoMocks.getReservationByIdRepo).not.toHaveBeenCalled();
    });

    it("returns null when the reservation is missing", async () => {
        repoMocks.getReservationByIdRepo.mockResolvedValueOnce(null);

        await expect(getReservationById(reservationId)).resolves.toBeNull();
    });

    it("trims a reservation code before reading", async () => {
        const result = await getReservationByCode("  RES-ABC234  ");

        expect(result).toEqual(reservationRow);
        expect(repoMocks.getReservationByCodeRepo).toHaveBeenCalledWith(
            "RES-ABC234",
        );
    });

    it("rejects an empty reservation code without querying", async () => {
        await expect(getReservationByCode("   ")).rejects.toThrow();
        expect(repoMocks.getReservationByCodeRepo).not.toHaveBeenCalled();
    });
});
