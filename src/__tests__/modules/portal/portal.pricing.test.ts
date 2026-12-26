import { describe, expect, it } from "vitest";

import {
    formatPeso,
    getBookingTotal,
    getExtraGuestTotal,
    getSessionMinutes,
    getSessionPrice,
    isValidEmail,
} from "@/modules/booking/portal/portal.pricing";
import { toCents } from "@/modules/booking/booking.rules";
import {
    canExtendSession,
    formatSlot,
    getTimeStarts,
    isBlockOpen,
    parseSlot,
    toStartTime,
    toStudioDateString,
} from "@/modules/booking/portal/portal.schedule";

import { createPortalData } from "./portal.test-data";

function addonId(data: ReturnType<typeof createPortalData>, name: string) {
    const addon = data.addons.find((item) => item.name === name);
    if (!addon) {
        throw new Error(`Missing add-on ${name}`);
    }
    return addon.id;
}

describe("portal pricing", () => {
    it("doubles the session price and duration when extended", () => {
        const solo = createPortalData().packages[0];

        expect(getSessionPrice(solo, false)).toBe(50000);
        expect(getSessionPrice(solo, true)).toBe(100000);
        expect(getSessionMinutes(solo, true)).toBe(30);
    });

    it("charges extra guests like the booking service and adds add-ons", () => {
        const data = createPortalData();
        const solo = data.packages[0];
        const draft = {
            packageId: solo.id,
            day: 19,
            time: "9:00 AM",
            extended: false,
            name: "Ana Reyes",
            email: "ana@example.com",
            // The child fills an included place first, so two adults are extra.
            guests: { adults: 3, children: 1, toddlers: 1, pets: 3 },
            backdrops: ["Brown"],
            addonQuantities: {
                [addonId(data, "Extra Photo Print")]: 3,
                [addonId(data, "Physical Flash Drive (USB)")]: 1,
            },
            occasion: "",
        };

        expect(getExtraGuestTotal(solo, draft.guests)).toBe(40000);
        expect(getBookingTotal(solo, draft, data.addons)).toBe(127000);
    });

    it("formats and parses centavos without floating-point pesos", () => {
        expect(toCents("150.00")).toBe(15000);
        expect(toCents("40.5")).toBe(4050);
        expect(formatPeso(150000)).toBe("₱1,500");
        expect(formatPeso(4050)).toBe("₱40.50");
    });

    it("validates email addresses", () => {
        expect(isValidEmail("ana@example.com")).toBe(true);
        expect(isValidEmail("")).toBe(false);
        expect(isValidEmail("not-an-email")).toBe(false);
    });
});

describe("portal schedule", () => {
    it("formats and parses slot labels consistently", () => {
        expect(formatSlot(540)).toBe("9:00 AM");
        expect(formatSlot(840)).toBe("2:00 PM");
        expect(parseSlot("9:00 AM")).toBe(540);
        expect(toStartTime("2:00 PM")).toBe("14:00");
    });

    it("offers hourly starts and skips the lunch hour", () => {
        const data = createPortalData();
        const solo = data.packages[0];

        expect(getTimeStarts(data.schedule, "morning", solo.minutes)).toEqual([
            480, 540, 600, 660,
        ]);
        expect(getTimeStarts(data.schedule, "afternoon", solo.minutes)).toEqual([
            780, 840, 900, 960, 1020,
        ]);
    });

    it("closes booked, past, and lunch starts", () => {
        // A reservation at 10:00 AM Manila on 19 December.
        const data = createPortalData([new Date("2026-12-19T02:00:00Z")]);
        const solo = data.packages[0];

        expect(isBlockOpen(data.schedule, solo, 19, 600)).toBe(false);
        expect(isBlockOpen(data.schedule, solo, 19, 540)).toBe(true);
        expect(isBlockOpen(data.schedule, solo, 19, 720)).toBe(false);
        // 9:00 AM today is already past at 9:30 AM.
        expect(isBlockOpen(data.schedule, solo, 18, 540)).toBe(false);
        expect(isBlockOpen(data.schedule, solo, 18, 600)).toBe(true);
    });

    it("extends only into the next open hour", () => {
        const data = createPortalData([new Date("2026-12-19T02:00:00Z")]);
        const solo = data.packages[0];

        expect(canExtendSession(data.schedule, solo, 19, "9:00 AM")).toBe(false);
        expect(canExtendSession(data.schedule, solo, 19, "11:00 AM")).toBe(false);
        expect(canExtendSession(data.schedule, solo, 19, "1:00 PM")).toBe(true);
        expect(canExtendSession(data.schedule, solo, 19, "5:00 PM")).toBe(false);
    });

    it("marks blocked dates as full", () => {
        const data = createPortalData([], ["2026-12-25"]);
        const christmas = data.schedule.days.find((day) => day.day === 25);

        expect(christmas?.isFull).toBe(true);
    });

    it("maps day numbers past the month's end to the next month", () => {
        const { schedule } = createPortalData();

        expect(schedule.initialWeekStart).toBe(14);
        expect(schedule.days).toHaveLength(21);
        expect(schedule.days[20].day).toBe(34);
        expect(toStudioDateString(schedule, 32)).toBe("2027-01-01");
    });
});
