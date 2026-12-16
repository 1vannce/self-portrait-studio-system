import { describe, expect, it } from "vitest";

import {
    areBackToBack,
    generateDaySlots,
    getDayAvailability,
    isPastGracePeriod,
    isShortNotice,
    isWithinOperatingHours,
    listBookingStartTimes,
    noticeDeadline,
    STUDIO_SCHEDULE_CONFIG,
    studioDayBounds,
    toMinutes,
    toSeconds,
    toStudioDate,
    toStudioInstant,
} from "@/db/studio-schedule";

describe("Studio scheduling configuration", () => {
    it("uses the studio operating hours, grace period, and notice window", () => {
        expect(STUDIO_SCHEDULE_CONFIG).toEqual({
            operatingHours: { openTime: "08:00", closeTime: "18:00" },
            gracePeriodMinutes: 10,
            advanceNoticeWorkingDays: 3,
            bookingIntervalMinutes: 60,
            lunchBreak: { startTime: "12:00", endTime: "13:00" },
            utcOffsetMinutes: 480,
        });
    });

    it("converts studio times to seconds and minutes", () => {
        expect(toSeconds("08:15")).toBe(8 * 3600 + 15 * 60);
        expect(toSeconds("08:15:30")).toBe(8 * 3600 + 15 * 60 + 30);
        expect(toMinutes("17:45:59")).toBe(17 * 60 + 45);
        expect(() => toSeconds("25:00")).toThrow(RangeError);
    });
});

describe("Operating hours (8 am to 6 pm, every day)", () => {
    it("accepts slots inside the hours", () => {
        expect(
            isWithinOperatingHours({ startTime: "08:00", endTime: "08:15" }),
        ).toBe(true);
        expect(
            isWithinOperatingHours({
                startTime: "17:30:00",
                endTime: "18:00:00",
            }),
        ).toBe(true);
    });

    it("refuses slots outside the hours or ending before they start", () => {
        expect(
            isWithinOperatingHours({ startTime: "07:45", endTime: "08:00" }),
        ).toBe(false);
        expect(
            isWithinOperatingHours({ startTime: "17:45", endTime: "18:15" }),
        ).toBe(false);
        expect(
            isWithinOperatingHours({ startTime: "10:00", endTime: "09:45" }),
        ).toBe(false);
        expect(
            isWithinOperatingHours({
                startTime: "17:45:00",
                endTime: "18:00:30",
            }),
        ).toBe(false);
    });

    it("fills a day with back-to-back slots, including Sunday", () => {
        const slots = generateDaySlots("2026-12-13", 15); // a Sunday
        expect(slots).toHaveLength(40);
        expect(slots[0]).toEqual({
            date: "2026-12-13",
            startTime: "08:00",
            endTime: "08:15",
        });
        expect(slots.at(-1)).toEqual({
            date: "2026-12-13",
            startTime: "17:45",
            endTime: "18:00",
        });
        expect(areBackToBack(slots)).toBe(true);
    });

    it("rejects invalid dates and slot lengths", () => {
        expect(() => generateDaySlots("2026-02-30", 15)).toThrow(RangeError);
        expect(() => generateDaySlots("2026-12-13", 0)).toThrow(RangeError);
        expect(() => generateDaySlots("2026-12-13", 15.5)).toThrow(RangeError);
    });
});

describe("Session extensions", () => {
    const first = { date: "2026-12-14", startTime: "09:00", endTime: "09:15" };

    it("accepts consecutive slots in any order", () => {
        expect(
            areBackToBack([
                { date: "2026-12-14", startTime: "09:15", endTime: "09:30" },
                first,
            ]),
        ).toBe(true);
    });

    it("refuses a gap, a different day, or no slots", () => {
        expect(
            areBackToBack([
                first,
                { date: "2026-12-14", startTime: "09:30", endTime: "09:45" },
            ]),
        ).toBe(false);
        expect(
            areBackToBack([
                first,
                { date: "2026-12-15", startTime: "09:15", endTime: "09:30" },
            ]),
        ).toBe(false);
        expect(areBackToBack([])).toBe(false);
    });
});

describe("Late arrival grace period", () => {
    it("allows up to 10 minutes late", () => {
        expect(isPastGracePeriod("10:00", "10:10")).toBe(false);
    });

    it("flags more than 10 minutes late, counting seconds", () => {
        expect(isPastGracePeriod("10:00", "10:11")).toBe(true);
        expect(isPastGracePeriod("10:00:00", "10:10:59")).toBe(true);
    });
});

describe("Short notice (less than 3 working days)", () => {
    it("counts back 3 working days, skipping the weekend", () => {
        expect(noticeDeadline("2026-12-17")).toBe("2026-12-14"); // Thu -> Mon
        expect(noticeDeadline("2026-12-14")).toBe("2026-12-09"); // Mon -> Wed
    });

    it("is fine on or before the deadline and short after it", () => {
        expect(isShortNotice("2026-12-14", "2026-12-17")).toBe(false);
        expect(isShortNotice("2026-12-15", "2026-12-17")).toBe(true);
    });
});

describe("Studio local time (Asia/Manila, UTC+8)", () => {
    it("converts a studio date and time to an instant and back", () => {
        expect(toStudioInstant("2026-12-18", "08:00").toISOString()).toBe(
            "2026-12-18T00:00:00.000Z",
        );
        expect(toStudioInstant("2026-12-18", "17:00").toISOString()).toBe(
            "2026-12-18T09:00:00.000Z",
        );
        expect(toStudioDate(new Date("2026-12-17T16:00:00Z"))).toBe(
            "2026-12-18",
        );
        expect(toStudioDate(new Date("2026-12-17T15:59:59Z"))).toBe(
            "2026-12-17",
        );
    });

    it("bounds a studio day from local midnight to the next midnight", () => {
        const { start, end } = studioDayBounds("2026-12-18");
        expect(start.toISOString()).toBe("2026-12-17T16:00:00.000Z");
        expect(end.toISOString()).toBe("2026-12-18T16:00:00.000Z");
    });

    it("rejects dates that do not exist", () => {
        expect(() => toStudioInstant("2026-02-30", "08:00")).toThrow(
            RangeError,
        );
    });
});

describe("Booking start times (hourly, minus lunch)", () => {
    it("starts on the hour from 8 AM to 5 PM and skips the lunch hour", () => {
        expect(listBookingStartTimes()).toEqual([
            "08:00",
            "09:00",
            "10:00",
            "11:00",
            "13:00",
            "14:00",
            "15:00",
            "16:00",
            "17:00",
        ]);
    });
});

describe("Day availability", () => {
    const date = "2026-12-18";
    const dayBefore = new Date("2026-12-17T04:00:00Z");

    function statuses(result: ReturnType<typeof getDayAvailability>) {
        return Object.fromEntries(
            result.startTimes.map((slot) => [slot.startTime, slot.status]),
        );
    }

    it("lists every start time as open on a free future day", () => {
        const result = getDayAvailability({
            date,
            now: dayBefore,
            isBlocked: false,
            heldStarts: [],
        });
        expect(result.isBlocked).toBe(false);
        expect(result.startTimes).toHaveLength(9);
        expect(result.startTimes.every((slot) => slot.status === "open")).toBe(
            true,
        );
        expect(result.startTimes[0]).toEqual({
            startTime: "08:00",
            scheduledAt: new Date("2026-12-18T00:00:00Z"),
            status: "open",
        });
    });

    it("lists no start times on a blocked date", () => {
        expect(
            getDayAvailability({
                date,
                now: dayBefore,
                isBlocked: true,
                heldStarts: [toStudioInstant(date, "09:00")],
            }),
        ).toEqual({ date, isBlocked: true, startTimes: [] });
    });

    it("marks the hours held by reservations as booked", () => {
        const result = statuses(
            getDayAvailability({
                date,
                now: dayBefore,
                isBlocked: false,
                heldStarts: [
                    toStudioInstant(date, "09:00"),
                    toStudioInstant(date, "15:00"),
                ],
            }),
        );
        expect(result["08:00"]).toBe("open");
        expect(result["09:00"]).toBe("booked");
        expect(result["10:00"]).toBe("open");
        expect(result["15:00"]).toBe("booked");
    });

    it("blocks both hours a reservation off the hour overlaps", () => {
        const result = statuses(
            getDayAvailability({
                date,
                now: dayBefore,
                isBlocked: false,
                heldStarts: [toStudioInstant(date, "10:20")],
            }),
        );
        expect(result["09:00"]).toBe("open");
        expect(result["10:00"]).toBe("booked");
        expect(result["11:00"]).toBe("booked");
        expect(result["13:00"]).toBe("open");
    });

    it("marks start times at or before now as past", () => {
        const result = statuses(
            getDayAvailability({
                date,
                now: toStudioInstant(date, "10:00"),
                isBlocked: false,
                heldStarts: [toStudioInstant(date, "09:00")],
            }),
        );
        expect(result["08:00"]).toBe("past");
        expect(result["09:00"]).toBe("past");
        expect(result["10:00"]).toBe("past");
        expect(result["11:00"]).toBe("open");
    });

    it("rejects an invalid date", () => {
        expect(() =>
            getDayAvailability({
                date: "18-12-2026",
                now: dayBefore,
                isBlocked: false,
                heldStarts: [],
            }),
        ).toThrow(RangeError);
    });
});
