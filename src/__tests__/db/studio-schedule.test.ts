import { describe, expect, it } from "vitest";

import {
    areBackToBack,
    generateDaySlots,
    isPastGracePeriod,
    isShortNotice,
    isWithinOperatingHours,
    noticeDeadline,
    STUDIO_SCHEDULE_CONFIG,
    toMinutes,
    toSeconds,
} from "@/db/studio-schedule";

describe("Studio scheduling configuration", () => {
    it("uses the studio operating hours, grace period, and notice window", () => {
        expect(STUDIO_SCHEDULE_CONFIG).toEqual({
            operatingHours: { openTime: "08:00", closeTime: "18:00" },
            gracePeriodMinutes: 10,
            advanceNoticeWorkingDays: 3,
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
