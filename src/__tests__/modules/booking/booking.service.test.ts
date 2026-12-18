import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    resolveBookingLink: vi.fn(),
    getPackageById: vi.fn(),
    getActiveAddons: vi.fn(),
    getDayAvailabilityForDate: vi.fn(),
    createBookingRepo: vi.fn(),
}));

vi.mock("@/modules/booking-links/booking-links.service", () => ({
    resolveBookingLink: mocks.resolveBookingLink,
}));
vi.mock("@/modules/package/package.service", () => ({
    getPackageById: mocks.getPackageById,
}));
vi.mock("@/modules/addon/addon.service", () => ({
    getActiveAddons: mocks.getActiveAddons,
}));
vi.mock("@/modules/availability/availability.service", () => ({
    getDayAvailabilityForDate: mocks.getDayAvailabilityForDate,
}));
vi.mock("@/modules/booking/booking.repository", async () => {
    class BookingLinkUsedError extends Error {}
    return {
        BookingLinkUsedError,
        createBookingRepo: mocks.createBookingRepo,
    };
});

import { ActionError } from "@/lib/actions";
import { createBooking } from "@/modules/booking/booking.service";
import { BookingLinkUsedError } from "@/modules/booking/booking.repository";

const now = new Date("2026-12-17T04:00:00.000Z");
const ids = {
    pack: "22222222-2222-4222-8222-222222222222",
    person: "33333333-3333-4333-8333-333333333333",
    usb: "44444444-4444-4444-8444-444444444444",
};

function slot(startTime: string, status = "open") {
    return {
        startTime,
        status,
        scheduledAt: new Date(`2026-12-21T${startTime}:00+08:00`),
    };
}

const input = {
    token: "t".repeat(43),
    packageId: ids.pack,
    date: "2026-12-21",
    startTime: "09:00",
    extended: false,
    email: "ana@example.com",
    guests: { adults: 3, children: 0, toddlers: 0, pets: 0 },
    backdrops: ["Brown"],
    occasion: null,
    addons: [{ addonId: ids.usb, quantity: 5 }],
};

describe("createBooking", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.resolveBookingLink.mockResolvedValue({
            linkId: "55555555-5555-4555-8555-555555555555",
            customerId: "66666666-6666-4666-8666-666666666666",
            customerName: "Ana Reyes",
            expiresAt: new Date("2026-12-18T04:00:00.000Z"),
        });
        mocks.getPackageById.mockResolvedValue({
            id: ids.pack,
            isActive: true,
            isQuoteOnly: false,
            price: "500.00",
            sessionMin: 15,
            maxPax: 8,
            includedPax: 2,
            overtimeIntervalMin: 15,
            overtimeRate: "100.00",
        });
        mocks.getActiveAddons.mockResolvedValue([
            { id: ids.person, unit: "person", price: "150.00", allowsQuantity: true },
            { id: ids.usb, unit: "unit", price: "250.00", allowsQuantity: false },
        ]);
        mocks.getDayAvailabilityForDate.mockResolvedValue({
            date: "2026-12-21",
            isBlocked: false,
            startTimes: [slot("09:00"), slot("10:00"), slot("11:00", "booked")],
        });
        mocks.createBookingRepo.mockImplementation(async (plan) =>
            plan.reservations.map((r: { code: string }, i: number) => ({
                id: `id-${i}`,
                code: r.code,
            })),
        );
    });

    it("prices the package, the extra person, and add-ons on the server", async () => {
        const result = await createBooking(input, now);

        // 500 package + 1 extra person (3 adults, 2 included) 150 + one USB 250
        // (quantity forced to 1 because the add-on does not allow quantity).
        expect(result.total).toBe("900.00");
        const plan = mocks.createBookingRepo.mock.calls[0][0];
        expect(plan.addons).toEqual([
            { addonId: ids.person, quantity: 1, unitPrice: "150.00" },
            { addonId: ids.usb, quantity: 1, unitPrice: "250.00" },
        ]);
        expect(plan.customer).toEqual({
            type: "existing",
            customerId: "66666666-6666-4666-8666-666666666666",
            email: "ana@example.com",
        });
        expect(plan.reservations[0]).toMatchObject({
            packagePrice: "500.00",
            sessionMin: 15,
            pax: 3,
            backdrop: "brown",
        });
    });

    it("books a second reservation in the next hour when extended", async () => {
        const result = await createBooking({ ...input, extended: true }, now);

        const plan = mocks.createBookingRepo.mock.calls[0][0];
        expect(plan.reservations).toHaveLength(2);
        expect(plan.reservations[1].scheduledAt).toEqual(
            new Date("2026-12-21T10:00:00+08:00"),
        );
        // Each reservation is at the full package price.
        expect(result.total).toBe("1400.00");
        expect(result.codes).toHaveLength(2);
    });

    it("refuses a time that is booked, or an extension into a booked hour", async () => {
        await expect(
            createBooking({ ...input, startTime: "11:00" }, now),
        ).rejects.toMatchObject({ code: "CONFLICT" });
        await expect(
            createBooking({ ...input, startTime: "10:00", extended: true }, now),
        ).rejects.toMatchObject({ code: "CONFLICT" });
        expect(mocks.createBookingRepo).not.toHaveBeenCalled();
    });

    it("refuses an invalid or already used link", async () => {
        mocks.resolveBookingLink.mockResolvedValue(null);
        await expect(createBooking(input, now)).rejects.toMatchObject({
            code: "FORBIDDEN",
        });

        mocks.resolveBookingLink.mockResolvedValue({ linkId: "x", customerId: "y" });
        mocks.createBookingRepo.mockRejectedValue(new BookingLinkUsedError());
        await expect(createBooking(input, now)).rejects.toMatchObject({
            code: "FORBIDDEN",
        });
    });

    it("turns an overlap caught by the database into a conflict", async () => {
        mocks.createBookingRepo.mockRejectedValue({ code: "23P01" });

        await expect(createBooking(input, now)).rejects.toBeInstanceOf(ActionError);
        await expect(createBooking(input, now)).rejects.toMatchObject({
            code: "CONFLICT",
        });
    });

    it("creates a Messenger contact customer from the submitted name and email", async () => {
        mocks.resolveBookingLink.mockResolvedValue({
            linkId: "55555555-5555-4555-8555-555555555555",
            customerId: null,
            messengerContactId: "77777777-7777-4777-8777-777777777777",
            customerName: "",
            expiresAt: new Date("2026-12-18T04:00:00.000Z"),
        });

        await createBooking({ ...input, name: "  Ana Reyes  " }, now);

        const plan = mocks.createBookingRepo.mock.calls[0][0];
        expect(plan.customer).toEqual({
            type: "new",
            fullName: "Ana Reyes",
            email: "ana@example.com",
            messengerContactId: "77777777-7777-4777-8777-777777777777",
        });
    });

    it("requires a name for a Messenger contact link", async () => {
        mocks.resolveBookingLink.mockResolvedValue({
            linkId: "55555555-5555-4555-8555-555555555555",
            customerId: null,
            messengerContactId: "77777777-7777-4777-8777-777777777777",
            customerName: "",
            expiresAt: new Date("2026-12-18T04:00:00.000Z"),
        });

        await expect(createBooking(input, now)).rejects.toMatchObject({
            code: "VALIDATION_ERROR",
            message: "Enter your full name.",
        });
        expect(mocks.createBookingRepo).not.toHaveBeenCalled();
    });

    it("rejects a quote-only package and extra-guest add-ons chosen by hand", async () => {
        mocks.getPackageById.mockResolvedValue({
            id: ids.pack,
            isActive: true,
            isQuoteOnly: true,
            price: null,
            sessionMin: null,
        });
        await expect(createBooking(input, now)).rejects.toMatchObject({
            code: "NOT_FOUND",
        });
    });

    it("does not let the customer add an extra-person add-on themselves", async () => {
        await expect(
            createBooking(
                { ...input, addons: [{ addonId: ids.person, quantity: 3 }] },
                now,
            ),
        ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    });
});
