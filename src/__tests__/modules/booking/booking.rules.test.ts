import { describe, expect, it } from "vitest";

import {
    checkGroupSize,
    countExtraGuests,
    countInFrame,
    pickBackdrop,
} from "@/modules/booking/booking.rules";

const soloDuo = { includedPax: 2, maxPax: 8 };
const squad = { includedPax: 4, maxPax: 8 };
const guests = (overrides: Partial<Parameters<typeof countInFrame>[0]>) => ({
    adults: 0,
    children: 0,
    toddlers: 0,
    pets: 0,
    ...overrides,
});

describe("Booking rules", () => {
    it("charges nobody extra inside the included places", () => {
        expect(countExtraGuests(guests({ adults: 2 }), soloDuo)).toEqual({
            extraAdults: 0,
            extraChildren: 0,
            extraPets: 0,
        });
    });

    it("lets kids fill the included places before adults", () => {
        // 2 included places: both kids take them, so both adults are extra.
        expect(
            countExtraGuests(guests({ adults: 2, children: 2 }), soloDuo),
        ).toEqual({ extraAdults: 2, extraChildren: 0, extraPets: 0 });
    });

    it("charges kids beyond the included places as extra kids", () => {
        expect(
            countExtraGuests(guests({ adults: 1, children: 3 }), soloDuo),
        ).toEqual({ extraAdults: 1, extraChildren: 1, extraPets: 0 });
    });

    it("does not charge toddlers and gives the first two pets free", () => {
        expect(
            countExtraGuests(guests({ adults: 2, toddlers: 3, pets: 3 }), soloDuo),
        ).toEqual({ extraAdults: 0, extraChildren: 0, extraPets: 1 });
    });

    it("counts toddlers but not pets in the photo", () => {
        expect(countInFrame(guests({ adults: 2, toddlers: 1, pets: 5 }))).toBe(3);
    });

    it("rejects a group over the package maximum", () => {
        expect(
            checkGroupSize(guests({ adults: 6, children: 2, toddlers: 1 }), squad),
        ).toMatch(/up to 8/);
        expect(checkGroupSize(guests({ adults: 4 }), squad)).toBeNull();
    });

    it("rejects a session with only toddlers", () => {
        expect(checkGroupSize(guests({ toddlers: 2 }), squad)).toMatch(
            /adult or child/,
        );
    });

    it("limits Solo/Duo to one backdrop and keeps the first for Squad", () => {
        expect(pickBackdrop(["brown", "white"], false)).toBeNull();
        expect(pickBackdrop(["brown"], false)).toBe("brown");
        expect(pickBackdrop(["white", "black"], true)).toBe("white");
        expect(pickBackdrop([], true)).toBeNull();
    });

    it("rejects a backdrop the studio does not have, and repeats", () => {
        expect(pickBackdrop(["neon"], true)).toBeNull();
        expect(pickBackdrop(["brown", "<script>"], true)).toBeNull();
        expect(pickBackdrop(["brown", "brown"], true)).toBeNull();
    });
});
