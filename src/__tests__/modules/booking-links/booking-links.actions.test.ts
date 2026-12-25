import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const requireActiveStaff = vi.hoisted(() => vi.fn());
const issueBookingLink = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireActiveStaff }));
vi.mock("@/modules/booking-links/booking-links.service", () => ({
    issueBookingLink,
}));

import { ActionError } from "@/lib/actions";
import { createCustomerBookingLinkAction } from "@/modules/booking-links/booking-links.actions";

const customerId = "550e8400-e29b-41d4-a716-446655440000";
const actorId = "550e8400-e29b-41d4-a716-446655440001";
const token = "A".repeat(43);
const expiresAt = new Date("2026-12-26T04:00:00Z");

describe("Create booking link action", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubEnv("APP_URL", "https://studio.example/");
        requireActiveStaff.mockResolvedValue({ id: actorId, role: "staff" });
        issueBookingLink.mockResolvedValue({ token, expiresAt });
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("returns the portal link and records the signed-in staff member", async () => {
        await expect(
            createCustomerBookingLinkAction(customerId),
        ).resolves.toEqual({
            success: true,
            data: {
                bookingUrl: `https://studio.example/portal?token=${token}`,
                expiresAt,
            },
        });
        expect(issueBookingLink).toHaveBeenCalledWith({ customerId }, actorId);
    });

    it("creates nothing without an active staff session", async () => {
        requireActiveStaff.mockRejectedValue(
            new ActionError("UNAUTHORIZED", "You must sign in."),
        );

        await expect(
            createCustomerBookingLinkAction(customerId),
        ).resolves.toMatchObject({ success: false, code: "UNAUTHORIZED" });
        expect(issueBookingLink).not.toHaveBeenCalled();
    });

    it("rejects an invalid customer id", async () => {
        await expect(
            createCustomerBookingLinkAction("not-an-id"),
        ).resolves.toMatchObject({ success: false, code: "VALIDATION_ERROR" });
        expect(issueBookingLink).not.toHaveBeenCalled();
    });

    it("says when the customer no longer exists", async () => {
        issueBookingLink.mockRejectedValue(
            new ActionError("NOT_FOUND", "Customer not found."),
        );

        await expect(
            createCustomerBookingLinkAction(customerId),
        ).resolves.toMatchObject({
            success: false,
            code: "NOT_FOUND",
            error: "Customer not found.",
        });
    });

    it("stores no link when APP_URL is missing", async () => {
        vi.stubEnv("APP_URL", "");

        await expect(
            createCustomerBookingLinkAction(customerId),
        ).resolves.toMatchObject({ success: false, code: "UNKNOWN" });
        expect(issueBookingLink).not.toHaveBeenCalled();
    });
});
