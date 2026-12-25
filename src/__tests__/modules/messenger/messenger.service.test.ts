import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    upsertMessengerContactRepo: vi.fn(),
    issueBookingLink: vi.fn(),
}));

vi.mock("@/modules/messenger/messenger.repository", () => ({
    upsertMessengerContactRepo: mocks.upsertMessengerContactRepo,
}));
vi.mock("@/modules/booking-links/booking-links.service", () => ({
    issueBookingLink: mocks.issueBookingLink,
}));

import { issueMessengerBookingLink } from "@/modules/messenger/messenger.service";

const now = new Date("2026-12-18T04:00:00.000Z");
const contactId = "11111111-1111-4111-8111-111111111111";
const customerId = "22222222-2222-4222-8222-222222222222";

describe("Messenger booking link service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.APP_URL = "https://studio.example/";
        mocks.issueBookingLink.mockResolvedValue({
            token: "A".repeat(43),
            expiresAt: new Date("2026-12-19T04:00:00.000Z"),
        });
    });

    it("issues a contact link for a Messenger user with no customer yet", async () => {
        mocks.upsertMessengerContactRepo.mockResolvedValue({
            id: contactId,
            psid: "12345",
            displayName: "Ana Reyes",
            customerId: null,
        });

        const result = await issueMessengerBookingLink(
            { psid: "12345", displayName: "Ana Reyes" },
            now,
        );

        expect(mocks.upsertMessengerContactRepo).toHaveBeenCalledWith({
            psid: "12345",
            displayName: "Ana Reyes",
            now,
        });
        expect(mocks.issueBookingLink).toHaveBeenCalledWith(
            { messengerContactId: contactId },
            null,
            now,
        );
        expect(result).toEqual({
            bookingUrl: `https://studio.example/portal?token=${"A".repeat(43)}`,
            expiresAt: new Date("2026-12-19T04:00:00.000Z"),
        });
    });

    it("issues a customer link when the Messenger contact is linked", async () => {
        mocks.upsertMessengerContactRepo.mockResolvedValue({
            id: contactId,
            psid: "12345",
            displayName: null,
            customerId,
        });

        await issueMessengerBookingLink({ psid: "12345" }, now);

        expect(mocks.upsertMessengerContactRepo).toHaveBeenCalledWith({
            psid: "12345",
            displayName: null,
            now,
        });
        expect(mocks.issueBookingLink).toHaveBeenCalledWith(
            { customerId },
            null,
            now,
        );
    });

    it.each(["{{user_full_name}}", " {{ user_full_name }} ", "Ana {{last_name}}"])(
        "treats the unfilled name %j as no name and still issues a link",
        async (displayName) => {
            mocks.upsertMessengerContactRepo.mockResolvedValue({
                id: contactId,
                psid: "12345",
                displayName: null,
                customerId: null,
            });

            const result = await issueMessengerBookingLink(
                { psid: "12345", displayName },
                now,
            );

            expect(mocks.upsertMessengerContactRepo).toHaveBeenCalledWith({
                psid: "12345",
                displayName: null,
                now,
            });
            expect(result.bookingUrl).toContain("/portal?token=");
        },
    );

    it("rejects a malformed payload before touching the database", async () => {
        await expect(
            issueMessengerBookingLink({ psid: "" }, now),
        ).rejects.toThrow();
        expect(mocks.upsertMessengerContactRepo).not.toHaveBeenCalled();
    });

    it("refuses an unfilled PSID, so people never share one contact", async () => {
        await expect(
            issueMessengerBookingLink(
                { psid: "{{psid}}", displayName: "Ana Reyes" },
                now,
            ),
        ).rejects.toThrow("The Messenger PSID was not filled in.");
        expect(mocks.upsertMessengerContactRepo).not.toHaveBeenCalled();
        expect(mocks.issueBookingLink).not.toHaveBeenCalled();
    });
});
