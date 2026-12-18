import { describe, expect, it } from "vitest";

import { getPortalFixtureData } from "@/modules/portal/portal.fixture";
import {
    getBookingTotal,
    getExtraGuestTotal,
    getSessionMinutes,
    getSessionPrice,
    isValidEmail,
} from "@/modules/portal/portal.pricing";
import {
    formatSlot,
    isBlockOpen,
    parseSlot,
} from "@/modules/portal/portal.schedule";

function createData() {
    return getPortalFixtureData({
        mapboxToken: "",
        messengerUrl: "https://m.me/",
    });
}

describe("portal pricing", () => {
    it("doubles the session price and duration when extended", () => {
        const solo = createData().packages[0];

        expect(getSessionPrice(solo, false)).toBe(500);
        expect(getSessionPrice(solo, true)).toBe(1000);
        expect(getSessionMinutes(solo, true)).toBe(30);
    });

    it("adds extra guests and selected add-ons to the total", () => {
        const data = createData();
        const solo = data.packages[0];
        const draft = {
            packageId: solo.id,
            day: 16,
            time: "9:15 AM",
            extended: false,
            name: "Ana Reyes",
            email: "ana@example.com",
            guests: { adults: 3, children: 1, toddlers: 1, pets: 3 },
            backdrops: ["Brown"],
            addonIds: ["print", "usb"],
            occasion: "",
        };

        expect(getExtraGuestTotal(solo, draft.guests)).toBe(350);
        expect(getBookingTotal(solo, draft, data.addons)).toBe(1140);
    });

    it("validates email addresses", () => {
        expect(isValidEmail("ana@example.com")).toBe(true);
        expect(isValidEmail("")).toBe(false);
        expect(isValidEmail("not-an-email")).toBe(false);
    });
});

describe("portal schedule", () => {
    it("formats and parses slot labels consistently", () => {
        expect(formatSlot(555)).toBe("9:15 AM");
        expect(formatSlot(855)).toBe("2:15 PM");
        expect(parseSlot("9:15 AM")).toBe(555);
        expect(parseSlot("2:15 PM")).toBe(855);
    });

    it("keeps booked starts closed and free starts open", () => {
        const data = createData();
        const solo = data.packages[0];

        expect(isBlockOpen(data.schedule, solo, 16, 525)).toBe(false);
        expect(isBlockOpen(data.schedule, solo, 16, 480)).toBe(true);
        expect(isBlockOpen(data.schedule, solo, 20, 480)).toBe(false);
    });
});
