import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getAllCustomersAction = vi.hoisted(() => vi.fn());
const createCustomerBookingLinkAction = vi.hoisted(() => vi.fn());
const notify = vi.hoisted(() => vi.fn());

vi.mock("@/components/shell/useFrontDesk", () => ({
    useFrontDesk: () => ({ version: 0, notify }),
}));
vi.mock("@/modules/customers/customers.actions", () => ({
    getAllCustomersAction,
}));
vi.mock("@/modules/booking-links/booking-links.actions", () => ({
    createCustomerBookingLinkAction,
}));

import BookingLinksView from "@/modules/booking-links/components/BookingLinksView";
import type { ResponseCustomerDTO } from "@/schemas";

const timestamp = new Date("2026-12-16T02:00:00Z");
const bookingUrl = `https://studio.example/portal?token=${"A".repeat(43)}`;

const ana: ResponseCustomerDTO = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    fullName: "Ana Reyes",
    email: "ana@example.com",
    mobile: "09171234567",
    createdAt: timestamp,
    updatedAt: timestamp,
};
const ben: ResponseCustomerDTO = {
    ...ana,
    id: "550e8400-e29b-41d4-a716-446655440001",
    fullName: "Ben Cruz",
    email: "ben@example.com",
    mobile: null,
};

function search(text: string) {
    fireEvent.change(screen.getByLabelText("Search customers"), {
        target: { value: text },
    });
}

function stubClipboard(writeText: () => Promise<void>) {
    Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
    });
}

describe("BookingLinksView", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getAllCustomersAction.mockResolvedValue({
            success: true,
            data: [ana, ben],
        });
        createCustomerBookingLinkAction.mockResolvedValue({
            success: true,
            data: { bookingUrl, expiresAt: new Date("2026-12-26T04:00:00Z") },
        });
    });

    afterEach(() => {
        Reflect.deleteProperty(navigator, "clipboard");
    });

    it.each(["ana r", "ANA@example", "0917 123", "+63 917", "639171234567"])(
        "finds a customer by %j",
        async (text) => {
            render(<BookingLinksView />);
            await screen.findByText("Ben Cruz");

            search(text);

            expect(screen.getByText("Ana Reyes")).toBeTruthy();
            expect(screen.queryByText("Ben Cruz")).toBeNull();
        },
    );

    it("says when no customer matches", async () => {
        render(<BookingLinksView />);
        await screen.findByText("Ben Cruz");

        search("nobody");
        expect(screen.getByText("No customers match this search")).toBeTruthy();

        search("()");
        expect(screen.getByText("No customers match this search")).toBeTruthy();
    });

    it("creates a link for the chosen customer and copies it", async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        stubClipboard(writeText);
        render(<BookingLinksView />);

        fireEvent.click(
            await screen.findByRole("button", {
                name: "Create link for Ana Reyes",
            }),
        );

        expect(
            await screen.findByRole("dialog", {
                name: "Booking link for Ana Reyes",
            }),
        ).toBeTruthy();
        expect(createCustomerBookingLinkAction).toHaveBeenCalledWith(ana.id);
        expect(screen.getByLabelText("Link")).toHaveProperty(
            "value",
            bookingUrl,
        );

        fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

        expect(await screen.findByText(/^Link copied/)).toBeTruthy();
        expect(writeText).toHaveBeenCalledWith(bookingUrl);
    });

    it("tells staff to copy by hand when the browser blocks it", async () => {
        stubClipboard(vi.fn().mockRejectedValue(new Error("blocked")));
        render(<BookingLinksView />);

        fireEvent.click(
            await screen.findByRole("button", {
                name: "Create link for Ana Reyes",
            }),
        );
        fireEvent.click(
            await screen.findByRole("button", { name: "Copy link" }),
        );

        expect(
            await screen.findByText(/^The browser blocked copying/),
        ).toBeTruthy();
    });

    it("shows the server's message when the link cannot be created", async () => {
        createCustomerBookingLinkAction.mockResolvedValue({
            success: false,
            code: "NOT_FOUND",
            error: "Customer not found.",
        });
        render(<BookingLinksView />);

        fireEvent.click(
            await screen.findByRole("button", {
                name: "Create link for Ben Cruz",
            }),
        );

        await waitFor(() =>
            expect(notify).toHaveBeenCalledWith("Customer not found."),
        );
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("loads again after an error", async () => {
        getAllCustomersAction.mockResolvedValueOnce({
            success: false,
            code: "UNKNOWN",
            error: "Unable to load customers. Please try again.",
        });
        render(<BookingLinksView />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Try again" }),
        );

        expect(await screen.findByText("Ana Reyes")).toBeTruthy();
    });
});
