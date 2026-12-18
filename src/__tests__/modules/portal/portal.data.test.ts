import { describe, expect, it } from "vitest";

import { getScheduleWindow } from "@/modules/booking/portal/portal.data";

import { createPortalData, NOW } from "./portal.test-data";

describe("portal data", () => {
    it("shows the current studio week and the two after it", () => {
        expect(getScheduleWindow(NOW)).toEqual({
            from: "2026-12-14",
            to: "2027-01-03",
            year: 2026,
            monthIndex: 11,
            today: 18,
            weekStart: 14,
        });
    });

    it("uses the studio date, not UTC, near midnight", () => {
        // 11 PM UTC on the 17th is already 7 AM on the 18th in Manila.
        const window = getScheduleWindow(new Date("2026-12-17T23:00:00Z"));
        expect(window.today).toBe(18);
    });

    it("lists fixed packages before quote-only ones with prices in centavos", () => {
        const { packages } = createPortalData();

        expect(packages.map((pack) => pack.name)).toEqual([
            "Solo/Duo",
            "Squad",
            "Custom Package",
        ]);
        expect(packages[0]).toMatchObject({
            price: 50000,
            priceLabel: "₱500",
            imageKey: "solo",
            allowsMultipleBackdrops: false,
            extraAdultPrice: 15000,
            extraChildPrice: 10000,
            extraPetPrice: 10000,
        });
        expect(packages[0].chips[0]).toBe("15 min");
        expect(packages[1].allowsMultipleBackdrops).toBe(true);
        expect(packages[2]).toMatchObject({
            isQuoteOnly: true,
            priceLabel: "By quote",
            imageKey: "custom",
        });
    });

    it("keeps guest add-ons out of the add-on picker", () => {
        const { addons } = createPortalData();
        const names = addons.map((addon) => addon.name);

        expect(names).toContain("Extra Photo Print");
        expect(names).not.toContain("Extra Person");
        expect(names).not.toContain("Extra Kid (Ages 6-12)");
        expect(names).not.toContain("Extra Pet");
    });

    it("prefills the customer and how long the link has left", () => {
        const data = createPortalData();

        expect(data.customer.fullName).toBe("Ana Reyes");
        expect(data.bookingLinkExpiresInHours).toBe(24);
        expect(data.backdrops.map((backdrop) => backdrop.name)).toEqual([
            "Brown",
            "White",
            "Black",
            "Gray",
        ]);
    });
});
