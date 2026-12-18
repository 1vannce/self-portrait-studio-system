import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

const repoMocks = vi.hoisted(() => ({
    getBlockedDatesRepo: vi.fn(),
    getHeldStartsRepo: vi.fn(),
}));

vi.mock("@/modules/availability/availability.repository", () => repoMocks);

import {
    getAvailabilityForRange,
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

    it("builds every day of a range from one pair of queries", async () => {
        repoMocks.getBlockedDatesRepo.mockResolvedValue(["2026-12-25"]);
        repoMocks.getHeldStartsRepo.mockResolvedValue([
            new Date("2026-12-24T01:00:00Z"),
        ]);

        const days = await getAvailabilityForRange(
            "2026-12-24",
            "2026-12-26",
            dayBefore,
        );

        expect(repoMocks.getHeldStartsRepo).toHaveBeenCalledTimes(1);
        expect(repoMocks.getHeldStartsRepo).toHaveBeenCalledWith(
            new Date("2026-12-23T16:00:00Z"),
            new Date("2026-12-26T16:00:00Z"),
        );
        expect(days.map((day) => day.date)).toEqual([
            "2026-12-24",
            "2026-12-25",
            "2026-12-26",
        ]);
        expect(
            days[0].startTimes.find((slot) => slot.startTime === "09:00")?.status,
        ).toBe("booked");
        expect(days[1].isBlocked).toBe(true);
        expect(
            days[2].startTimes.find((slot) => slot.startTime === "09:00")?.status,
        ).toBe("open");
    });

    it("rejects a range longer than the calendar limit", async () => {
        await expect(
            getAvailabilityForRange("2026-01-01", "2026-12-31", dayBefore),
        ).rejects.toThrow(ZodError);
    });
});
