import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    listConfirmedStartsRepo: vi.fn(),
    changeReservationRepo: vi.fn(),
    getReservationByIdRepo: vi.fn(),
    getBlockedDates: vi.fn(),
}));

vi.mock("@/modules/reservations/reservation.repository", () => ({
    MobileBelongsToAnotherError: class extends Error {},
    listConfirmedStartsRepo: mocks.listConfirmedStartsRepo,
    changeReservationRepo: mocks.changeReservationRepo,
    getReservationByIdRepo: mocks.getReservationByIdRepo,
    getReservationByCodeRepo: vi.fn(),
    insertStaffReservationRepo: vi.fn(),
    listReservationsRepo: vi.fn(),
    setReservationAddonRepo: vi.fn(),
}));
vi.mock("@/modules/availability/availability.service", () => ({
    getBlockedDates: mocks.getBlockedDates,
    getDayAvailabilityForDate: vi.fn(),
}));
vi.mock("@/modules/booking/booking.terms", () => ({
    buildSessionTerms: vi.fn(),
    withReservationCodes: vi.fn(),
}));
vi.mock("@/modules/addon/addon.service", () => ({ getAddonById: vi.fn() }));

import { markClosingNoShows } from "@/modules/reservations/no-show.service";

type Row = { id: string; status: string; scheduledAt: Date };

const uuid = (n: number) =>
    `550e8400-e29b-41d4-a716-44665544000${n}`;
const at = (time: string) => new Date(`2026-12-22T${time}:00+08:00`);
const afterClosing = at("18:05");

/** A small stand-in for the table, so a second run sees what the first saved. */
let table: Row[] = [];

function book(row: Partial<Row> & { id: string }): Row {
    const saved = { status: "confirmed", scheduledAt: at("10:00"), ...row };
    table.push(saved);
    return saved;
}

describe("markClosingNoShows", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        table = [];
        mocks.getBlockedDates.mockResolvedValue([]);
        mocks.listConfirmedStartsRepo.mockImplementation(
            async (from: Date, to: Date) =>
                table
                    .filter(
                        (row) =>
                            row.status === "confirmed" &&
                            row.scheduledAt >= from &&
                            row.scheduledAt < to,
                    )
                    .map(({ id, scheduledAt }) => ({ id, scheduledAt })),
        );
        mocks.changeReservationRepo.mockImplementation(async (id, decide) => {
            const row = table.find((item) => item.id === id);
            if (!row) {
                return false;
            }
            Object.assign(row, decide({ ...row }));
            return true;
        });
        mocks.getReservationByIdRepo.mockImplementation(async (id) => {
            const row = table.find((item) => item.id === id);
            return {
                ...row,
                code: "RES-ABC234",
                customerId: uuid(9),
                customerName: "Ana Reyes",
                packageId: uuid(9),
                packageName: "Solo/Duo",
                pax: 2,
                pets: 0,
                occasion: null,
                backdrop: "brown",
                packagePrice: "500.00",
                sessionMin: 15,
                overtimeIntervalMin: 15,
                overtimeRate: "150.00",
                startedAt: null,
                endedAt: null,
                overtimeCharge: "0.00",
                createdAt: at("08:00"),
                updatedAt: at("08:00"),
                addOns: [],
                payments: [],
            };
        });
    });

    it("marks only bookings still confirmed, with the system as the actor", async () => {
        const missed = book({ id: uuid(1) });
        const lastHour = book({ id: uuid(2), scheduledAt: at("17:00") });
        const arrived = book({ id: uuid(3), status: "checked_in" });
        const tomorrow = book({
            id: uuid(4),
            scheduledAt: new Date("2026-12-23T08:00:00+08:00"),
        });

        expect(await markClosingNoShows(afterClosing)).toEqual({
            marked: 2,
            skipped: 0,
            failed: 0,
        });
        expect(missed.status).toBe("no_show");
        expect(lastHour.status).toBe("no_show");
        expect(arrived.status).toBe("checked_in");
        expect(tomorrow.status).toBe("confirmed");
        expect(mocks.changeReservationRepo).toHaveBeenCalledWith(
            uuid(1),
            expect.any(Function),
            { actorId: null, now: afterClosing },
        );
    });

    it("changes nothing on a second run", async () => {
        book({ id: uuid(1) });
        await markClosingNoShows(afterClosing);
        expect(await markClosingNoShows(at("18:06"))).toEqual({
            marked: 0,
            skipped: 0,
            failed: 0,
        });
        expect(mocks.changeReservationRepo).toHaveBeenCalledTimes(1);
    });

    it("leaves today's bookings alone before closing", async () => {
        const missed = book({ id: uuid(1) });
        await markClosingNoShows(at("17:59"));
        expect(missed.status).toBe("confirmed");
    });

    it("skips a booking on a date the studio was closed", async () => {
        const closedDay = book({ id: uuid(1) });
        mocks.getBlockedDates.mockResolvedValue(["2026-12-22"]);
        expect(await markClosingNoShows(afterClosing)).toMatchObject({
            marked: 0,
            skipped: 1,
        });
        expect(closedDay.status).toBe("confirmed");
        expect(mocks.getBlockedDates).toHaveBeenCalledWith(
            "2026-12-15",
            "2026-12-22",
        );
    });

    it("skips a booking staff checked in or moved after it was listed", async () => {
        const arrived = book({ id: uuid(1) });
        const moved = book({ id: uuid(2) });
        mocks.listConfirmedStartsRepo.mockResolvedValue([
            { id: arrived.id, scheduledAt: arrived.scheduledAt },
            { id: moved.id, scheduledAt: moved.scheduledAt },
        ]);
        arrived.status = "checked_in";
        moved.scheduledAt = new Date("2026-12-23T10:00:00+08:00");

        expect(await markClosingNoShows(afterClosing)).toEqual({
            marked: 0,
            skipped: 2,
            failed: 0,
        });
        expect(arrived.status).toBe("checked_in");
        expect(moved.status).toBe("confirmed");
    });

    it("carries on when one booking cannot be saved", async () => {
        const logSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        book({ id: uuid(1) });
        const second = book({ id: uuid(2) });
        mocks.changeReservationRepo.mockRejectedValueOnce(
            new Error("connection lost"),
        );
        expect(await markClosingNoShows(afterClosing)).toEqual({
            marked: 1,
            skipped: 0,
            failed: 1,
        });
        expect(second.status).toBe("no_show");
        logSpy.mockRestore();
    });
});
