import { createHash } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

const repoMocks = vi.hoisted(() => ({
    insertBookingLinkRepo: vi.fn(),
    getOpenBookingLinkRepo: vi.fn(),
}));

vi.mock(
    "@/modules/booking-links/booking-links.repository",
    () => repoMocks,
);

import {
    BOOKING_LINK_TTL_HOURS,
    issueBookingLink,
    resolveBookingLink,
} from "@/modules/booking-links/booking-links.service";

const customerId = "11111111-1111-4111-8111-111111111111";
const now = new Date("2026-12-17T04:00:00.000Z");

describe("Booking link service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("stores only the hash of the token and expires it in 24 hours", async () => {
        const { token, expiresAt } = await issueBookingLink(
            { customerId },
            null,
            now,
        );

        expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(expiresAt.getTime() - now.getTime()).toBe(
            BOOKING_LINK_TTL_HOURS * 60 * 60 * 1000,
        );
        const stored = repoMocks.insertBookingLinkRepo.mock.calls[0][0];
        expect(stored.tokenHash).toBe(
            createHash("sha256").update(token).digest("hex"),
        );
        expect(JSON.stringify(stored)).not.toContain(token);
    });

    it("issues a link for a Messenger contact", async () => {
        const { token } = await issueBookingLink(
            { messengerContactId: customerId },
            null,
            now,
        );

        expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(repoMocks.insertBookingLinkRepo).toHaveBeenCalledWith(
            expect.objectContaining({ messengerContactId: customerId }),
        );
    });

    it("looks a token up by its hash", async () => {
        const { token } = await issueBookingLink(
            { customerId },
            null,
            now,
        );
        repoMocks.getOpenBookingLinkRepo.mockResolvedValue({ linkId: "x" });

        await resolveBookingLink(token, now);

        expect(repoMocks.getOpenBookingLinkRepo).toHaveBeenCalledWith(
            createHash("sha256").update(token).digest("hex"),
            now,
        );
    });

    it("rejects a malformed token without touching the database", async () => {
        await expect(resolveBookingLink("not-a-token", now)).resolves.toBeNull();
        expect(repoMocks.getOpenBookingLinkRepo).not.toHaveBeenCalled();
    });
});
