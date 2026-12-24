import { beforeEach, describe, expect, it, vi } from "vitest";

import { buildSeedData } from "@/db/seed-data";

import { NOW } from "./portal.test-data";

const mocks = vi.hoisted(() => ({
    resolveBookingLink: vi.fn(),
    getActivePackages: vi.fn(),
    getActiveAddons: vi.fn(),
    getAvailabilityForRange: vi.fn(),
    ip: { value: "203.0.113.1" },
}));

vi.mock("@/modules/booking-links/booking-links.service", () => ({
    resolveBookingLink: mocks.resolveBookingLink,
}));
vi.mock("@/modules/package/package.service", () => ({
    getActivePackages: mocks.getActivePackages,
}));
vi.mock("@/modules/addon/addon.service", () => ({
    getActiveAddons: mocks.getActiveAddons,
}));
vi.mock("@/modules/availability/availability.service", () => ({
    getAvailabilityForRange: mocks.getAvailabilityForRange,
}));
vi.mock("next/headers", () => ({
    headers: async () => ({
        get: (name: string) => {
            if (name === "x-forwarded-for") {
                return mocks.ip.value;
            }
            return null;
        },
    }),
}));

import { loadPortal } from "@/modules/booking/portal/portal.loader";

const token = "A".repeat(43);
const seed = buildSeedData(NOW);
let ipCounter = 0;

describe("loadPortal", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        ipCounter += 1;
        mocks.ip.value = `198.51.100.${ipCounter}`;
        mocks.resolveBookingLink.mockResolvedValue({
            linkId: "00000010-0000-4000-8000-000000000001",
            customerId: seed.customers[0].id,
            messengerContactId: null,
            customerName: "Ana Reyes",
            expiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
        });
        mocks.getActivePackages.mockResolvedValue(seed.packages);
        mocks.getActiveAddons.mockResolvedValue(seed.addons);
        mocks.getAvailabilityForRange.mockResolvedValue([]);
    });

    it("returns portal data for an open link", async () => {
        const result = await loadPortal(token, NOW);

        expect(result.status).toBe("ready");
        if (result.status === "ready") {
            expect(result.data.customer.fullName).toBe("Ana Reyes");
            expect(result.data.bookingLinkExpiresInHours).toBe(1);
        }
        expect(mocks.getAvailabilityForRange).toHaveBeenCalledWith(
            "2026-12-14",
            "2027-01-03",
            NOW,
        );
    });

    it("marks a Messenger contact link and allows a missing display name", async () => {
        mocks.resolveBookingLink.mockResolvedValue({
            linkId: "00000010-0000-4000-8000-000000000001",
            customerId: null,
            messengerContactId: "00000010-0000-4000-8000-000000000002",
            customerName: "",
            expiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
        });

        const result = await loadPortal(token, NOW);

        expect(result.status).toBe("ready");
        if (result.status === "ready") {
            expect(result.data.customer).toEqual({
                fullName: "",
                isMessengerContact: true,
            });
        }
    });

    it("asks for a name when a contact was saved with an unfilled placeholder", async () => {
        mocks.resolveBookingLink.mockResolvedValue({
            linkId: "00000010-0000-4000-8000-000000000001",
            customerId: null,
            messengerContactId: "00000010-0000-4000-8000-000000000002",
            customerName: "{{user_full_name}}",
            expiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
        });

        const result = await loadPortal(token, NOW);

        expect(result.status).toBe("ready");
        if (result.status === "ready") {
            expect(result.data.customer.fullName).toBe("");
        }
    });

    it("keeps the name on file for a linked customer", async () => {
        mocks.resolveBookingLink.mockResolvedValue({
            linkId: "00000010-0000-4000-8000-000000000001",
            customerId: seed.customers[0].id,
            messengerContactId: null,
            customerName: "{{user_full_name}}",
            expiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
        });

        const result = await loadPortal(token, NOW);

        expect(result.status).toBe("ready");
        if (result.status === "ready") {
            expect(result.data.customer.fullName).toBe("{{user_full_name}}");
        }
    });

    it("treats a missing or repeated token as invalid without a lookup", async () => {
        expect(await loadPortal(undefined, NOW)).toEqual({ status: "invalid" });
        expect(await loadPortal([token, token], NOW)).toEqual({
            status: "invalid",
        });
        expect(mocks.resolveBookingLink).not.toHaveBeenCalled();
    });

    it("reads no catalog data when the link is not open", async () => {
        mocks.resolveBookingLink.mockResolvedValue(null);

        expect(await loadPortal(token, NOW)).toEqual({ status: "invalid" });
        expect(mocks.getActivePackages).not.toHaveBeenCalled();
    });

    it("pauses booking when only quote-only packages are active", async () => {
        mocks.getActivePackages.mockResolvedValue(
            seed.packages.filter((pack) => pack.isQuoteOnly),
        );

        expect(await loadPortal(token, NOW)).toEqual({ status: "unavailable" });
    });

    it("stops looking up tokens after 30 attempts from one address", async () => {
        mocks.resolveBookingLink.mockResolvedValue(null);
        for (let attempt = 0; attempt < 30; attempt += 1) {
            await loadPortal(token, NOW);
        }

        expect(await loadPortal(token, NOW)).toEqual({ status: "rate_limited" });
        expect(mocks.resolveBookingLink).toHaveBeenCalledTimes(30);
    });
});
