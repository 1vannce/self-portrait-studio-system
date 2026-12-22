import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    changeReservationRepo: vi.fn(),
    insertStaffReservationRepo: vi.fn(),
    setReservationAddonRepo: vi.fn(),
    getReservationByIdRepo: vi.fn(),
    getDayAvailabilityForDate: vi.fn(),
    buildSessionTerms: vi.fn(),
    getAddonById: vi.fn(),
}));

vi.mock("@/modules/reservations/reservation.repository", () => {
    class MobileBelongsToAnotherError extends Error {
        constructor(readonly fullName: string) {
            super("taken");
        }
    }
    return {
        MobileBelongsToAnotherError,
        changeReservationRepo: mocks.changeReservationRepo,
        insertStaffReservationRepo: mocks.insertStaffReservationRepo,
        setReservationAddonRepo: mocks.setReservationAddonRepo,
        getReservationByIdRepo: mocks.getReservationByIdRepo,
        getReservationByCodeRepo: vi.fn(),
        listReservationsRepo: vi.fn(),
    };
});
vi.mock("@/modules/availability/availability.service", () => ({
    getDayAvailabilityForDate: mocks.getDayAvailabilityForDate,
}));
vi.mock("@/modules/booking/booking.terms", () => ({
    buildSessionTerms: mocks.buildSessionTerms,
    withReservationCodes: (save: (code: () => string) => unknown) =>
        save(() => "RES-ABC234"),
}));
vi.mock("@/modules/addon/addon.service", () => ({
    getAddonById: mocks.getAddonById,
}));

import { MobileBelongsToAnotherError } from "@/modules/reservations/reservation.repository";
import {
    createStaffReservation,
    rescheduleReservation,
    takeReservationStep,
} from "@/modules/reservations/reservation.service";

const id = "550e8400-e29b-41d4-a716-446655440000";
const actor = { actorId: "550e8400-e29b-41d4-a716-446655440001" };
const now = new Date("2026-12-22T10:20:00+08:00");
const tenAm = new Date("2026-12-22T10:00:00+08:00");

const saved = {
    id,
    code: "RES-ABC234",
    customerId: id,
    customerName: "Ana Reyes",
    packageId: id,
    packageName: "Solo/Duo",
    scheduledAt: tenAm,
    pax: 2,
    pets: 0,
    occasion: null,
    backdrop: "brown",
    status: "checked_in",
    packagePrice: "500.00",
    sessionMin: 15,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
    startedAt: null as Date | null,
    endedAt: null,
    overtimeCharge: "0.00",
    createdAt: now,
    updatedAt: now,
    addOns: [],
    payments: [],
};

const walkIn = {
    kind: "walk_in" as const,
    packageId: id,
    date: "2026-12-22",
    startTime: "10:00",
    fullName: "Ana Reyes",
    email: "ana@example.com",
    guests: { adults: 2, children: 0, toddlers: 0, pets: 0 },
    backdrops: ["brown"],
    occasion: null,
    addons: [],
};

/** Runs the service's decision on `current` and captures what it would save. */
function lockRow(current: Partial<typeof saved>) {
    const written: unknown[] = [];
    mocks.changeReservationRepo.mockImplementation(async (_id, decide) => {
        written.push(decide({ ...saved, ...current }));
        return true;
    });
    return written;
}

describe("front desk reservations", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.getReservationByIdRepo.mockResolvedValue(saved);
        mocks.insertStaffReservationRepo.mockResolvedValue(id);
        mocks.buildSessionTerms.mockResolvedValue({
            reservation: { packagePrice: "500.00" },
            addons: [],
        });
        mocks.getDayAvailabilityForDate.mockResolvedValue({
            startTimes: [
                { startTime: "10:00", status: "open", scheduledAt: tenAm },
                { startTime: "11:00", status: "booked", scheduledAt: tenAm },
            ],
        });
    });

    it("creates a walk-in in the running hour, already checked in", async () => {
        await createStaffReservation(walkIn, actor, now);

        // Looking an hour back is what keeps the running hour open.
        expect(mocks.getDayAvailabilityForDate).toHaveBeenCalledWith(
            "2026-12-22",
            new Date("2026-12-22T09:20:00+08:00"),
        );
        expect(mocks.insertStaffReservationRepo).toHaveBeenCalledWith(
            expect.objectContaining({ kind: "walk_in", status: "checked_in" }),
            { ...actor, now },
        );
    });

    it("creates a scheduled reservation as confirmed, with no look-back", async () => {
        await createStaffReservation({ ...walkIn, kind: "scheduled" }, actor, now);
        expect(mocks.getDayAvailabilityForDate).toHaveBeenCalledWith(
            "2026-12-22",
            now,
        );
        expect(mocks.insertStaffReservationRepo).toHaveBeenCalledWith(
            expect.objectContaining({ status: "confirmed" }),
            expect.anything(),
        );
    });

    it("refuses a walk-in for another day and a booked time", async () => {
        await expect(
            createStaffReservation({ ...walkIn, date: "2026-12-23" }, actor, now),
        ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
        await expect(
            createStaffReservation({ ...walkIn, startTime: "11:00" }, actor, now),
        ).rejects.toMatchObject({ code: "CONFLICT" });
        expect(mocks.insertStaffReservationRepo).not.toHaveBeenCalled();
    });

    it("explains a lost race and a mobile number saved for someone else", async () => {
        mocks.insertStaffReservationRepo.mockRejectedValueOnce({ code: "23P01" });
        await expect(
            createStaffReservation(walkIn, actor, now),
        ).rejects.toMatchObject({ code: "CONFLICT" });

        mocks.insertStaffReservationRepo.mockRejectedValueOnce(
            new MobileBelongsToAnotherError("Ben Cruz"),
        );
        await expect(createStaffReservation(walkIn, actor, now)).rejects.toThrow(
            "saved for Ben Cruz",
        );
    });

    it("works out overtime on the server when a session is completed", async () => {
        const written = lockRow({
            status: "in_session",
            startedAt: new Date("2026-12-22T09:50:00+08:00"),
        });
        await takeReservationStep(id, "complete_session", actor, now);
        // 30 minutes on a 15-minute package is one full overtime interval.
        expect(written).toEqual([
            { status: "completed", endedAt: now, overtimeCharge: "150.00" },
        ]);
    });

    it("reschedules only a confirmed reservation", async () => {
        const written = lockRow({ status: "confirmed" });
        const slot = { date: "2026-12-22", startTime: "10:00" };
        await rescheduleReservation(id, slot, actor, now);
        expect(written).toEqual([{ scheduledAt: tenAm }]);

        lockRow({ status: "in_session" });
        await expect(
            rescheduleReservation(id, slot, actor, now),
        ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("reports a reservation that does not exist", async () => {
        mocks.changeReservationRepo.mockResolvedValue(false);
        await expect(
            takeReservationStep(id, "check_in", actor, now),
        ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
});
