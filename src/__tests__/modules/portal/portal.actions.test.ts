import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";

const bookingMocks = vi.hoisted(() => ({ createBooking: vi.fn() }));
const headerValues = vi.hoisted(() => new Map<string, string>());

vi.mock("@/modules/booking/booking.service", () => bookingMocks);
vi.mock("next/headers", () => ({
    headers: async () => ({ get: (name: string) => headerValues.get(name) ?? null }),
}));

import { submitPortalBookingAction } from "@/modules/booking/portal/portal.actions";

let ipCounter = 0;

function useFreshIp() {
    ipCounter += 1;
    headerValues.set("x-forwarded-for", `203.0.113.${ipCounter}, 10.0.0.1`);
}

const input = {
    token: "A".repeat(43),
    packageId: "00000003-0000-4000-8000-000000000001",
    date: "2026-12-19",
    startTime: "09:00",
    extended: false,
    email: "ana@example.com",
    guests: { adults: 2, children: 0, toddlers: 0, pets: 0 },
    backdrops: ["Brown"],
    occasion: null,
    addons: [],
};

describe("submitPortalBookingAction", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useFreshIp();
        bookingMocks.createBooking.mockResolvedValue({
            codes: ["RES-ABC234"],
            scheduledAt: new Date("2026-12-19T01:00:00Z"),
            total: "500.00",
        });
    });

    it("returns the codes and server total of the created booking", async () => {
        const result = await submitPortalBookingAction(input);

        expect(result).toEqual({
            success: true,
            data: { codes: ["RES-ABC234"], total: "500.00" },
        });
        expect(bookingMocks.createBooking).toHaveBeenCalledWith(input);
    });

    it("rejects fields the booking schema does not allow, such as a price", async () => {
        const result = await submitPortalBookingAction({
            ...input,
            price: "1.00",
        } as typeof input);

        expect(result.success).toBe(false);
        expect(bookingMocks.createBooking).not.toHaveBeenCalled();
    });

    it("passes on booking errors such as a taken time", async () => {
        bookingMocks.createBooking.mockRejectedValue(
            new ActionError("CONFLICT", "That time was just taken. Please pick another time."),
        );

        const result = await submitPortalBookingAction(input);

        expect(result).toMatchObject({
            success: false,
            code: "CONFLICT",
            error: "That time was just taken. Please pick another time.",
        });
    });

    it("hides unexpected errors behind a generic message", async () => {
        bookingMocks.createBooking.mockRejectedValue(new Error("db down"));
        const logSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        const result = await submitPortalBookingAction(input);

        expect(result).toMatchObject({ success: false, code: "UNKNOWN" });
        if (!result.success) {
            expect(result.error).not.toContain("db down");
        }
        expect(logSpy).toHaveBeenCalledWith("Portal booking failed", "Error");
        expect(JSON.stringify(logSpy.mock.calls)).not.toContain(input.token);
        logSpy.mockRestore();
    });

    it("refuses an IP address after ten attempts in the window", async () => {
        for (let attempt = 0; attempt < 10; attempt += 1) {
            expect((await submitPortalBookingAction(input)).success).toBe(true);
        }

        const blocked = await submitPortalBookingAction(input);

        expect(blocked).toMatchObject({ success: false, code: "FORBIDDEN" });
        expect(bookingMocks.createBooking).toHaveBeenCalledTimes(10);
    });
});
