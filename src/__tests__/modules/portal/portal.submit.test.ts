import { describe, expect, it } from "vitest";

import { toBookingInput } from "@/modules/booking/portal/portal.submit";
import { CreateBookingDTO } from "@/schemas";

import { createPortalData } from "./portal.test-data";

const token = "A".repeat(43);

function draftFor(data: ReturnType<typeof createPortalData>) {
    const squad = data.packages[1];
    return {
        packageId: squad.id,
        day: 32,
        time: "2:00 PM",
        extended: true,
        name: "Ana Reyes",
        email: "  ana@example.com ",
        guests: { adults: 4, children: 1, toddlers: 0, pets: 0 },
        backdrops: ["Brown", "White"],
        addonQuantities: { [data.addons[0].id]: 3 },
        occasion: "  ",
    };
}

describe("toBookingInput", () => {
    it("sends choices the booking schema accepts, and no prices", () => {
        const data = createPortalData();
        const input = toBookingInput(token, draftFor(data), data.schedule);

        expect(input).toEqual({
            token,
            packageId: data.packages[1].id,
            date: "2027-01-01",
            startTime: "14:00",
            extended: true,
            name: "Ana Reyes",
            email: "ana@example.com",
            guests: { adults: 4, children: 1, toddlers: 0, pets: 0 },
            backdrops: ["Brown", "White"],
            occasion: null,
            addons: [{ addonId: data.addons[0].id, quantity: 3 }],
        });
        expect(CreateBookingDTO.safeParse(input).success).toBe(true);
    });

    it("returns null until a day and time are picked", () => {
        const data = createPortalData();

        expect(
            toBookingInput(token, { ...draftFor(data), day: null }, data.schedule),
        ).toBeNull();
        expect(
            toBookingInput(token, { ...draftFor(data), time: "" }, data.schedule),
        ).toBeNull();
    });
});
