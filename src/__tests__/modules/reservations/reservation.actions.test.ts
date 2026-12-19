import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";

const authMocks = vi.hoisted(() => ({
    requireActiveStaff: vi.fn(),
}));

const serviceMocks = vi.hoisted(() => ({
    listReservations: vi.fn(),
    getReservationById: vi.fn(),
}));

vi.mock("@/lib/auth", () => authMocks);
vi.mock("@/modules/reservations/reservation.service", () => serviceMocks);

import {
    getReservationByIdAction,
    getReservationsAction,
} from "@/modules/reservations/reservation.actions";

const reservationId = "550e8400-e29b-41d4-a716-446655440000";
const timestamp = new Date("2026-12-18T02:00:00Z");

const actor = {
    id: "550e8400-e29b-41d4-a716-446655440010",
    fullName: "Front Desk Staff",
    email: "frontdesk@example.com",
    role: "staff" as const,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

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

describe("Reservation actions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authMocks.requireActiveStaff.mockResolvedValue(actor);
        serviceMocks.listReservations.mockResolvedValue([reservationRow]);
        serviceMocks.getReservationById.mockResolvedValue(reservationRow);
    });

    it("denies reads when no active staff session exists", async () => {
        authMocks.requireActiveStaff.mockRejectedValue(
            new ActionError(
                "UNAUTHORIZED",
                "You must sign in with an active staff account.",
            ),
        );

        const listResult = await getReservationsAction();
        const detailResult = await getReservationByIdAction(reservationId);

        expect(listResult).toMatchObject({
            success: false,
            code: "UNAUTHORIZED",
        });
        expect(detailResult).toMatchObject({
            success: false,
            code: "UNAUTHORIZED",
        });
        expect(serviceMocks.listReservations).not.toHaveBeenCalled();
        expect(serviceMocks.getReservationById).not.toHaveBeenCalled();
    });

    it("returns reservations to active staff", async () => {
        const result = await getReservationsAction();

        expect(result).toEqual({ success: true, data: [reservationRow] });
        expect(authMocks.requireActiveStaff).toHaveBeenCalledOnce();
    });

    it("validates the reservation id before reading detail", async () => {
        const result = await getReservationByIdAction("not-a-uuid");

        expect(result).toMatchObject({
            success: false,
            code: "VALIDATION_ERROR",
        });
        expect(serviceMocks.getReservationById).not.toHaveBeenCalled();
    });

    it("returns NOT_FOUND when detail no longer exists", async () => {
        serviceMocks.getReservationById.mockResolvedValueOnce(null);

        const result = await getReservationByIdAction(reservationId);

        expect(result).toEqual({
            success: false,
            code: "NOT_FOUND",
            error: "Reservation not found.",
        });
    });

    it("returns one reservation detail", async () => {
        const result = await getReservationByIdAction(reservationId);

        expect(result).toEqual({ success: true, data: reservationRow });
        expect(serviceMocks.getReservationById).toHaveBeenCalledWith(
            reservationId,
        );
    });

    it("maps unexpected read failures to a safe message", async () => {
        serviceMocks.listReservations.mockRejectedValueOnce(new Error("db down"));

        const result = await getReservationsAction();

        expect(result).toEqual({
            success: false,
            code: "UNKNOWN",
            error: "Unable to load reservations. Please try again.",
        });
    });
});
