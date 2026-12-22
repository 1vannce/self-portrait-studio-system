import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    getTodayReservationsAction: vi.fn(),
    takeReservationStepAction: vi.fn(),
    getBookingOptionsAction: vi.fn(),
    setReservationAddonAction: vi.fn(),
    rescheduleReservationAction: vi.fn(),
    getStartTimesAction: vi.fn(),
}));

vi.mock("@/components/shell/useFrontDesk", () => ({
    useFrontDesk: () => ({
        version: 0,
        selectedId: null,
        select: vi.fn(),
        notify: vi.fn(),
    }),
}));
vi.mock("@/modules/reservations/reservation.actions", () => actionMocks);
vi.mock("@/modules/payments/payment.actions", () => ({
    recordPaymentAction: vi.fn(),
}));

import TodayView from "@/modules/reservations/components/TodayView";
import type { ReservationReadDTO } from "@/schemas";

const ana = "550e8400-e29b-41d4-a716-446655440000";
const ben = "550e8400-e29b-41d4-a716-446655440001";
const tenAm = new Date("2026-12-22T10:00:00+08:00");

function make(changes: Partial<ReservationReadDTO>): ReservationReadDTO {
    return {
        id: ana,
        code: "RES-ABC234",
        customerId: ana,
        customerName: "Ana Reyes",
        packageId: ana,
        packageName: "Solo/Duo",
        scheduledAt: tenAm,
        pax: 2,
        pets: 0,
        occasion: null,
        backdrop: "brown",
        status: "in_session",
        packagePrice: "500.00",
        sessionMin: 15,
        overtimeIntervalMin: 15,
        overtimeRate: "150.00",
        startedAt: tenAm,
        endedAt: null,
        overtimeCharge: "0.00",
        createdAt: tenAm,
        updatedAt: tenAm,
        addOns: [],
        payments: [],
        ...changes,
    };
}

const waiting = make({
    id: ben,
    code: "RES-BBB234",
    customerName: "Ben Cruz",
    status: "checked_in",
    startedAt: null,
});

async function settle(ms = 0) {
    await act(() => vi.advanceTimersByTimeAsync(ms));
}

describe("TodayView", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers({ now: new Date("2026-12-22T10:10:00+08:00") });
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("keeps showing a customer after their session, ready for payment", async () => {
        actionMocks.getTodayReservationsAction.mockResolvedValue({
            success: true,
            data: [make({}), waiting],
        });
        actionMocks.takeReservationStepAction.mockResolvedValue({
            success: true,
            data: make({ status: "completed", endedAt: tenAm }),
        });
        render(<TodayView />);
        await settle();

        fireEvent.click(
            screen.getByRole("button", { name: "Complete session" }),
        );
        const buttons = screen.getAllByRole("button", {
            name: "Complete session",
        });
        fireEvent.click(buttons[buttons.length - 1]);
        await settle();

        expect(
            screen.getByRole("heading", { name: "Ana Reyes" }),
        ).toBeTruthy();
        expect(
            screen.getByRole("button", { name: "Record payment" }),
        ).toBeTruthy();
    });

    it("does not switch customers when a refresh finds a more urgent one", async () => {
        actionMocks.getTodayReservationsAction
            .mockResolvedValueOnce({ success: true, data: [waiting] })
            .mockResolvedValue({ success: true, data: [make({}), waiting] });
        render(<TodayView />);
        await settle();
        await settle(60_000);

        expect(screen.getByText("Ana Reyes")).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Ben Cruz" })).toBeTruthy();
    });
});
