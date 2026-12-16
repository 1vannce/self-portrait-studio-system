import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

const repoMocks = vi.hoisted(() => ({
    getBlockedDatesRepo: vi.fn(),
    getHeldStartsRepo: vi.fn(),
}));

vi.mock("@/modules/availability/availability.repository", () => repoMocks);

import {
    getBlockedDates,
    getDayAvailabilityForDate,
} from "@/modules/availability/availability.service";

const date = "2026-12-18";
const dayBefore = new Date("2026-12-17T04:00:00Z");

describe("Availability service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        repoMocks.getBlockedDatesRepo.mockResolvedValue([]);
        repoMocks.getHeldStartsRepo.mockResolvedValue([]);
    });

    it("reads held reservations for the whole studio day", async () => {
        repoMocks.getHeldStartsRepo.mockResolvedValue([
            new Date("2026-12-18T01:00:00Z"),
        ]);

        const result = await getDayAvailabilityForDate(date, dayBefore);

        expect(repoMocks.getBlockedDatesRepo).toHaveBeenCalledWith(date, date);
        expect(repoMocks.getHeldStartsRepo).toHaveBeenCalledWith(
            new Date("2026-12-17T16:00:00Z"),
            new Date("2026-12-18T16:00:00Z"),
        );
        expect(result.isBlocked).toBe(false);
        expect(
            result.startTimes.find((slot) => slot.startTime === "09:00")
                ?.status,
        ).toBe("booked");
        expect(
            result.startTimes.find((slot) => slot.startTime === "08:00")
                ?.status,
        ).toBe("open");
    });

    it("returns no start times on a blocked date", async () => {
        repoMocks.getBlockedDatesRepo.mockResolvedValue([date]);

        await expect(
            getDayAvailabilityForDate(date, dayBefore),
        ).resolves.toEqual({ date, isBlocked: true, startTimes: [] });
    });

    it("rejects a malformed date before querying", async () => {
        await expect(
            getDayAvailabilityForDate("2026-13-01", dayBefore),
        ).rejects.toBeInstanceOf(ZodError);
        expect(repoMocks.getBlockedDatesRepo).not.toHaveBeenCalled();
        expect(repoMocks.getHeldStartsRepo).not.toHaveBeenCalled();
    });

    it("lists blocked dates for a calendar range", async () => {
        repoMocks.getBlockedDatesRepo.mockResolvedValue([
            "2026-12-25",
            "2026-12-30",
        ]);

        await expect(
            getBlockedDates("2026-12-01", "2026-12-31"),
        ).resolves.toEqual(["2026-12-25", "2026-12-30"]);
        expect(repoMocks.getBlockedDatesRepo).toHaveBeenCalledWith(
            "2026-12-01",
            "2026-12-31",
        );
    });

    it("rejects a reversed or overly long blocked date range", async () => {
        await expect(
            getBlockedDates("2026-12-31", "2026-12-01"),
        ).rejects.toBeInstanceOf(ZodError);
        await expect(
            getBlockedDates("2026-01-01", "2026-12-31"),
        ).rejects.toBeInstanceOf(ZodError);
        expect(repoMocks.getBlockedDatesRepo).not.toHaveBeenCalled();
    });
});
