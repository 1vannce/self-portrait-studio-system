import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    getReservationsAction: vi.fn(),
    getReservationByIdAction: vi.fn(),
}));

const frontDeskState = vi.hoisted(() => ({
    current: {
        isLoading: false,
    },
}));

vi.mock("@/components/shell/useFrontDesk", () => ({
    useFrontDesk: () => frontDeskState.current,
}));
vi.mock("@/modules/reservations/reservation.actions", () => actionMocks);

import type { ReservationReadDTO } from "@/schemas";
import ReservationsView from "@/modules/reservations/components/ReservationsView";

const timestamp = new Date("2026-12-18T02:00:00Z");
const scheduledAt = new Date("2026-12-20T01:00:00Z");
const reservationId = "550e8400-e29b-41d4-a716-446655440000";
const otherReservationId = "550e8400-e29b-41d4-a716-446655440010";

const baseReservation: ReservationReadDTO = {
    id: reservationId,
    code: "RES-ABC234",
    customerId: "550e8400-e29b-41d4-a716-446655440001",
    customerName: "Juan dela Cruz",
    packageId: "550e8400-e29b-41d4-a716-446655440002",
    packageName: "Solo/Duo",
    scheduledAt,
    pax: 2,
    pets: 1,
    occasion: "Birthday",
    backdrop: "brown",
    status: "confirmed",
    packagePrice: "500.00",
    sessionMin: 60,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
    startedAt: null,
    endedAt: null,
    overtimeCharge: "0.00",
    createdAt: timestamp,
    updatedAt: timestamp,
    addOns: [
        {
            id: "550e8400-e29b-41d4-a716-446655440020",
            reservationId,
            addonId: "550e8400-e29b-41d4-a716-446655440003",
            name: "Extra print",
            quantity: 2,
            unitPrice: "40.00",
            createdAt: timestamp,
            updatedAt: timestamp,
        },
    ],
    payments: [
        {
            id: "550e8400-e29b-41d4-a716-446655440030",
            reservationId,
            staffId: "550e8400-e29b-41d4-a716-446655440004",
            method: "cash",
            amount: "100.00",
            referenceNo: null,
            paidAt: timestamp,
            createdAt: timestamp,
            updatedAt: timestamp,
        },
    ],
};

const completedReservation: ReservationReadDTO = {
    ...baseReservation,
    id: otherReservationId,
    code: "RES-DEF567",
    customerName: "Maria Santos",
    packageName: "Squad",
    pax: 4,
    pets: 0,
    status: "completed",
    addOns: [],
    payments: [],
};

function pagedReservation(
    index: number,
    status: ReservationReadDTO["status"] = "confirmed",
): ReservationReadDTO {
    return {
        ...baseReservation,
        id: `550e8400-e29b-41d4-a716-44665545${String(index).padStart(4, "0")}`,
        code: `RES-PAGE${index}`,
        customerName: `Guest ${index}`,
        status,
        addOns: [],
        payments: [],
    };
}

describe("ReservationsView", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        frontDeskState.current = { isLoading: false };
        actionMocks.getReservationsAction.mockResolvedValue({
            success: true,
            data: [baseReservation, completedReservation],
        });
        actionMocks.getReservationByIdAction.mockResolvedValue({
            success: true,
            data: baseReservation,
        });
    });

    it("keeps the card skeleton while the workspace shell is loading", () => {
        frontDeskState.current = { isLoading: true };

        const { container } = render(<ReservationsView />);

        expect(
            screen.getByRole("heading", { name: "Reservations" }),
        ).toBeTruthy();
        expect(container.querySelector(".reservations-skeleton")).toBeTruthy();
        expect(actionMocks.getReservationsAction).not.toHaveBeenCalled();
    });

    it("shows a fixed table skeleton while reservations load", async () => {
        let resolveAction: ((value: unknown) => void) | undefined;
        actionMocks.getReservationsAction.mockReturnValueOnce(
            new Promise((resolve) => {
                resolveAction = resolve;
            }),
        );

        const { container } = render(<ReservationsView />);

        await waitFor(() => {
            expect(actionMocks.getReservationsAction).toHaveBeenCalled();
        });
        expect(container.querySelector(".reservations-skeleton")).toBeTruthy();
        expect(screen.queryByText("No reservations yet")).toBeNull();

        resolveAction?.({
            success: true,
            data: [baseReservation],
        });
        expect(await screen.findByText("RES-ABC234")).toBeTruthy();
        expect(container.querySelector(".reservations-skeleton")).toBeNull();
    });

    it("loads reservations into the table and filters by status", async () => {
        render(<ReservationsView />);

        expect(await screen.findByText("Juan dela Cruz")).toBeTruthy();
        expect(screen.getByText("Maria Santos")).toBeTruthy();
        expect(screen.getByText("Solo/Duo")).toBeTruthy();
        expect(screen.getByText("2 pax · 1 pet")).toBeTruthy();
        expect(screen.getByText("₱480.00 Balance")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /^Completed/ }));

        expect(screen.queryByText("Juan dela Cruz")).toBeNull();
        expect(screen.getByText("Maria Santos")).toBeTruthy();
    });

    it("paginates the fixed-height list and resets to page 1 when filtering", async () => {
        const rows = Array.from({ length: 14 }, (_, index) =>
            pagedReservation(index + 1, index === 13 ? "completed" : "confirmed"),
        );
        actionMocks.getReservationsAction.mockResolvedValueOnce({
            success: true,
            data: rows,
        });

        const { container } = render(<ReservationsView />);

        expect(await screen.findByText("Guest 1")).toBeTruthy();
        expect(container.querySelector(".reservations-list-body")).toBeTruthy();
        expect(screen.getByText("Showing 1–12 of 14")).toBeTruthy();
        expect(screen.getByText("Page 1 of 2")).toBeTruthy();
        expect(screen.queryByText("Guest 13")).toBeNull();
        expect(
            screen.getByRole("button", { name: "Previous" }),
        ).toHaveProperty("disabled", true);

        fireEvent.click(screen.getByRole("button", { name: "Next" }));

        expect(screen.getByText("Guest 13")).toBeTruthy();
        expect(screen.getByText("Guest 14")).toBeTruthy();
        expect(screen.queryByText("Guest 1")).toBeNull();
        expect(screen.getByText("Showing 13–14 of 14")).toBeTruthy();
        expect(screen.getByText("Page 2 of 2")).toBeTruthy();
        expect(
            screen.getByRole("button", { name: "Next" }),
        ).toHaveProperty("disabled", true);
        expect(
            screen.getByRole("button", { name: "Previous" }),
        ).toHaveProperty("disabled", false);

        fireEvent.click(screen.getByRole("button", { name: /^Completed/ }));

        expect(screen.getByText("Guest 14")).toBeTruthy();
        expect(screen.queryByText("Guest 13")).toBeNull();
        expect(screen.getByText("Showing 1–1 of 1")).toBeTruthy();
        expect(screen.getByText("Page 1 of 1")).toBeTruthy();
        expect(
            screen.getByRole("button", { name: "Previous" }),
        ).toHaveProperty("disabled", true);
    });

    it("shows an error with retry and reloads reservations", async () => {
        actionMocks.getReservationsAction
            .mockResolvedValueOnce({
                success: false,
                code: "UNKNOWN",
                error: "Unable to load reservations. Please try again.",
            })
            .mockResolvedValueOnce({
                success: true,
                data: [baseReservation],
            });

        render(<ReservationsView />);

        expect(
            await screen.findByText("Unable to load reservations"),
        ).toBeTruthy();
        expect(
            screen.getByText(
                "Unable to load reservations. Please try again.",
            ),
        ).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(await screen.findByText("Juan dela Cruz")).toBeTruthy();
        expect(actionMocks.getReservationsAction).toHaveBeenCalledTimes(2);
    });

    it("renders the empty state when there are no reservations", async () => {
        actionMocks.getReservationsAction.mockResolvedValueOnce({
            success: true,
            data: [],
        });

        render(<ReservationsView />);

        expect(await screen.findByText("No reservations yet")).toBeTruthy();
    });

    it("loads and displays a read-only reservation detail on Open", async () => {
        const { container } = render(<ReservationsView />);

        const openButtons = await screen.findAllByRole("button", {
            name: "Open",
        });
        fireEvent.click(openButtons[0]);

        await waitFor(() => {
            expect(actionMocks.getReservationByIdAction).toHaveBeenCalledWith(
                reservationId,
            );
        });
        expect(
            await screen.findByRole("heading", { name: "Juan dela Cruz" }),
        ).toBeTruthy();
        expect(
            container.querySelector(".detail-heading-name .badge")
                ?.textContent,
        ).toBe("₱480.00 Balance");
        expect(screen.getByText("Extra print ×2")).toBeTruthy();
        expect(screen.getByText("Birthday")).toBeTruthy();
        expect(screen.getByText("₱580.00")).toBeTruthy();
        expect(screen.getByText("₱480.00")).toBeTruthy();
        expect(screen.getByText("Cash · ₱100.00")).toBeTruthy();
        expect(
            screen.queryByRole("button", { name: "Check in customer" }),
        ).toBeNull();
        expect(
            screen.queryByRole("button", { name: "Record payment" }),
        ).toBeNull();
    });

    it("shows a detail error and retries loading the selected reservation", async () => {
        actionMocks.getReservationByIdAction
            .mockResolvedValueOnce({
                success: false,
                code: "UNKNOWN",
                error: "Unable to load the reservation. Please try again.",
            })
            .mockResolvedValueOnce({
                success: true,
                data: baseReservation,
            });

        render(<ReservationsView />);

        const openButtons = await screen.findAllByRole("button", {
            name: "Open",
        });
        fireEvent.click(openButtons[0]);

        expect(
            await screen.findByText("Unable to load reservation"),
        ).toBeTruthy();

        fireEvent.click(
            screen.getByRole("button", { name: "Try again" }),
        );

        expect(
            await screen.findByRole("heading", { name: "Juan dela Cruz" }),
        ).toBeTruthy();
        expect(actionMocks.getReservationByIdAction).toHaveBeenCalledTimes(2);
    });
});
